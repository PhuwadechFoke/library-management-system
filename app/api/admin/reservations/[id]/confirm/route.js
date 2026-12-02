import db from "@/lib/db";
import { NextResponse } from "next/server";
import { sendReservationReadyNotification } from "@/lib/borrow-reminders";
import { createNotification } from "@/lib/notifications";
import { acquireAvailableBookCopy, syncBookStockFromCopies } from "@/lib/bookCopies";

export async function POST(request, { params: { id } }) {
  try {
    const { approverId, bookCopyId, copyCode } = await request.json();

    const reservation = await db.reservation.findUnique({
      where: { id },
      include: {
        book: true,
        user: { include: { user: { select: { id: true, email: true } } } },
      },
    });

    if (!reservation) {
      return NextResponse.json({ message: "ไม่พบรายการจองนี้" }, { status: 404 });
    }

    const borrowDate = new Date();
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + reservation.numberOfDays);

    const result = await db.$transaction(async (tx) => {
      const claimedCopy = await acquireAvailableBookCopy(tx, {
        bookId: reservation.bookId,
        bookCopyId,
        copyCode,
      });

      // สร้างรายการยืมจริง
      const borrow = await tx.borrow.create({
        data: {
          bookId: reservation.bookId,
          bookCopyId: claimedCopy.id,
          borrowerId: reservation.userId,
          approverId,
          borrowDate,
          dueDate,
          numberOfDays: reservation.numberOfDays,
        },
        include: {
          bookCopy: { select: { id: true, copyCode: true } },
        },
      });

      // ลบรายการจองทิ้ง (จองสำเร็จแล้ว กลายเป็นการยืมจริง)
      await tx.reservation.delete({ where: { id } });

      // อัปเดตสต็อกคงเหลือ (BookCopy เปลี่ยนเป็น BORROWED และ Reservation หายไป 1 รายการ)
      await syncBookStockFromCopies(tx, reservation.bookId, { syncActive: true });

      // บันทึกกิจกรรม
      await tx.activity.create({
        data: {
          type: "CREATE_BORROW",
          userProfileId: approverId,
          bookId: reservation.bookId,
        },
      });

      return borrow;
    });

    // ส่ง in-app notification ให้ผู้ยืม
    const borrowerUserId = reservation.user?.user?.id;
    const copyLabel = result.bookCopy?.copyCode
      ? ` (รหัสเล่ม: ${result.bookCopy.copyCode})`
      : "";
    if (borrowerUserId) {
      await createNotification(db, {
        userId: borrowerUserId,
        title: `✅ อนุมัติการยืมหนังสือแล้ว`,
        message: `"${reservation.book.title}"${copyLabel} ได้รับการอนุมัติแล้ว กำหนดคืนวันที่ ${dueDate.toLocaleDateString("th-TH", { dateStyle: "long" })}`,
        link: "/books/my-books",
      });
    }

    let emailSent = false;
    try {
      await sendReservationReadyNotification({ reservation });
      emailSent = true;
    } catch (emailError) {
      // The reservation has already become a borrow record; do not undo that work
      // just because the mail provider is temporarily unavailable.
      console.error(`Could not send ready-for-pickup email for reservation ${id}:`, emailError);
    }

    return NextResponse.json({ ...result, emailSent }, { status: 201 });
  } catch (error) {
    console.error(error);
    const isClientError =
      error.message?.includes("รหัสหนังสือ") ||
      error.message?.includes("ไม่มีเล่มหนังสือ");
    return NextResponse.json(
      {
        message: isClientError
          ? error.message
          : "เกิดข้อผิดพลาดในการยืนยันการยืม",
        error: String(error),
      },
      { status: isClientError ? 400 : 500 }
    );
  }
}
