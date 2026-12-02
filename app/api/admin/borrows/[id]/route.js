import { NextResponse } from "next/server";
import db from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { getBookAvailabilityStatus } from "@/lib/bookAvailability";
import { syncBookStockFromCopies } from "@/lib/bookCopies";

// บังคับให้ Route นี้เป็น Dynamic เสมอเพื่อป้องกัน Error บน Vercel
export const dynamic = 'force-dynamic';

// GET สำหรับดึงข้อมูลการยืม 1 รายการ
export async function GET(request, { params: { id } }) {
  try {
    const borrow = await db.borrow.findUnique({
      where: { id },
      include: {
        book: true,
        bookCopy: {
          select: { id: true, copyCode: true, status: true, note: true },
        },
        borrower: true,
        approver: true,
        returnApprover: true,
      },
    });

    if (!borrow) {
      return NextResponse.json(
        { message: "ไม่พบข้อมูลการยืมนี้" },
        { status: 404 }
      );
    }

    return NextResponse.json(borrow);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการดึงข้อมูลการยืม", error: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request, { params: { id } }) {
  try {
    const body = await request.json();
    const {
      returnApproverId,
      returnDate,
      fine,
      damaged,
      status,
      bookId,
      markCopyDamaged,
    } = body;

    // ตรวจสอบว่า returnApproverId มีอยู่จริง
    if (returnApproverId) {
      const returnApprover = await db.userProfile.findUnique({
        where: {
          userId: returnApproverId,
        },
      });

      if (!returnApprover) {
        return NextResponse.json(
          { message: "ไม่พบผู้ใช้ที่ระบุสำหรับ returnApproverId" },
          { status: 404 }
        );
      }
    }

    // [Backend Validation] ดึงข้อมูลบันทึกการยืมปัจจุบัน
    const currentBorrow = await db.borrow.findUnique({
      where: { id },
      include: {
        book: true,
        bookCopy: true,
        borrower: { include: { user: { select: { id: true } } } },
      },
    });

    if (!currentBorrow) {
      return NextResponse.json({ message: "ไม่พบข้อมูลการยืมนี้" }, { status: 404 });
    }

    // ไม่ว่าจะเป็น RETURNED หรือ LOST ถือว่าทำรายการปิดยอดเคสนี้แล้ว
    const nextIsReturned = status === "RETURNED" || status === "LOST";

    // ค่าที่จะอัปเดตลงฐานข้อมูล
    const updateData = {
      returnApproverId,
      returnDate,
      isReturned: nextIsReturned,
      fine: parseInt(fine, 10) || 0,
      damaged: parseInt(damaged, 10) || 0,
      status,
    };

    const bookIdToUpdate = bookId || currentBorrow.bookId;

    const updatedBorrow = await db.$transaction(async (tx) => {
      const savedBorrow = await tx.borrow.update({
        where: { id },
        data: updateData,
      });

      if (!currentBorrow.isReturned && (status === "RETURNED" || status === "LOST")) {
        if (currentBorrow.bookCopyId) {
          const nextCopyStatus =
            status === "LOST"
              ? "LOST"
              : markCopyDamaged
              ? "DAMAGED"
              : "AVAILABLE";

          await tx.bookCopy.update({
            where: { id: currentBorrow.bookCopyId },
            data: { status: nextCopyStatus },
          });

          await syncBookStockFromCopies(tx, bookIdToUpdate, { syncActive: true });
        } else if (status === "RETURNED") {
          const updatedBook = await tx.book.update({
            where: { id: bookIdToUpdate },
            data: { remaining: { increment: 1 } },
          });
          await tx.book.update({
            where: { id: bookIdToUpdate },
            data: {
              active: updatedBook.remaining > 0,
              availabilityStatus: getBookAvailabilityStatus(updatedBook.remaining),
            },
          });
        }
      }

      return savedBorrow;
    });

    console.log("Updated Borrow:", updatedBorrow);

    // ส่ง in-app notification ให้ผู้ยืมเมื่อสถานะเปลี่ยน
    const borrowerUserId = currentBorrow.borrower?.user?.id;
    if (borrowerUserId && !currentBorrow.isReturned) {
      let title = "";
      let message = "";

      if (status === "RETURNED") {
        title = "✅ คืนหนังสือเรียบร้อยแล้ว";
        message = `"${currentBorrow.book?.title}" ได้รับการยืนยันการคืนเรียบร้อยแล้ว`;
        if (parseInt(fine) > 0) {
          message += ` (ค่าปรับ: ${parseInt(fine).toLocaleString("th-TH")} บาท)`;
        }
      } else if (status === "OVERDUE") {
        title = "⚠️ หนังสือเกินกำหนดคืน";
        message = `"${currentBorrow.book?.title}" เกินกำหนดคืนแล้ว กรุณานำมาคืนห้องสมุดโดยเร็ว`;
      } else if (status === "LOST") {
        title = "📋 บันทึกหนังสือสูญหาย";
        message = `"${currentBorrow.book?.title}" ถูกบันทึกว่าสูญหาย`;
        if (parseInt(fine) > 0) {
          message += ` (ค่าปรับ: ${parseInt(fine).toLocaleString("th-TH")} บาท)`;
        }
      }

      if (title) {
        await createNotification(db, {
          userId: borrowerUserId,
          title,
          message,
          link: "/books/my-books",
        });
      }
    }

    return NextResponse.json(updatedBorrow);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการอัปเดตข้อมูลการยืม", error: error.message },
      { status: 500 }
    );
  }
}