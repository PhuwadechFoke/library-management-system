import db from "@/lib/db";
import { NextResponse } from "next/server";
import { syncBookAvailabilityStatus } from "@/lib/bookAvailability";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { isStaffRole } from "@/lib/userRoles";

// api/admin/borrows/[id]/route.js
export async function GET(request, { params: { id } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ message: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
    const borrow = await db.borrow.findUnique({
      where: {
        id,
      },
      include: {
        book: true,
        borrower: true,
        approver: true,
        returnApprover: true,
      },
    });

    if (borrow && borrow.borrowerId !== session.user.id && !isStaffRole(session.user.role)) {
      return NextResponse.json({ message: "ไม่มีสิทธิ์ดูรายการยืมนี้" }, { status: 403 });
    }

    return NextResponse.json(borrow);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการดึงข้อมูลการยืม", error },
      { status: 500 }
    );
  }
}

// api/admin/borrows/[id]/update
export async function PUT(request, { params: { id } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ message: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
    if (!isStaffRole(session.user.role)) {
      return NextResponse.json({ message: "สำหรับเจ้าหน้าที่เท่านั้น" }, { status: 403 });
    }
    const body = await request.json();
    const { returnApproverId, returnDate, fine, damaged, status, bookId } = body;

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

    // ค่าที่จะอัปเดต
    const updateData = {
      returnApproverId,
      returnDate,
      isReturned: status !== "LOST",
      fine:parseInt(fine),
      damaged:parseInt(damaged),
      status,
    };

    // อัปเดตข้อมูลการยืมในฐานข้อมูล
    const updatedBorrow = await db.borrow.update({
      where: {
        id,
      },
      data: updateData,
    });

    console.log(updatedBorrow);

    // อัปเดตข้อมูลจำนวนหนังสือ ถ้าได้คืนแล้ว
      if (status !== "LOST") {
        const updateBook = await db.$transaction(async (tx) => {
          await tx.book.update({
            where: { id: bookId },
            data: { remaining: { increment: 1 } },
          });
          return syncBookAvailabilityStatus(tx, bookId);
        });
        console.log(updateBook);
      }

    return NextResponse.json(updatedBorrow);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการอัปเดตข้อมูลการยืม", error },
      { status: 500 }
    );
  }
}
