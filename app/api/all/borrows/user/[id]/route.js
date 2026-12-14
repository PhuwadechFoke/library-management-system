import db from "@/lib/db";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { isStaffRole } from "@/lib/userRoles";

// api/admin/books
export async function GET(request, { params: { id } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ message: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
    if (session.user.id !== id && !isStaffRole(session.user.role)) {
      return NextResponse.json({ message: "ไม่มีสิทธิ์ดูประวัติการยืมนี้" }, { status: 403 });
    }
    const borrows = await db.borrow.findMany({
      orderBy: {
        createdAt: "desc",
      },
      where: {
        borrowerId: id,
      },
      include: {
        book: true, // Assuming you want to include book details
        bookCopy: { select: { id: true, copyCode: true, status: true } },
        borrower: true, // Assuming you want to include borrower details
        approver: true, // Assuming you want to include approver details
        returnApprover: true, // Assuming you want to include approver details
      },
    });

    const filterBorrows = borrows.map((item) => {
      return {
        ...item,
        bookTitle: item.book?.title || "",
        bookCopyCode: item.bookCopy?.copyCode || "",
        borrowerName: `${item.borrower?.prefix || ""} ${
          item.borrower?.fullName || ""
        }`.trim(),
        borrowerProfileImage: item.borrower?.profileImage || "",
        borrowerEducation: `${item.borrower?.educationLevel || ""} ${
          item.borrower?.educationYear || ""
        }`.trim(),
        borrowerCodeNumber: item.borrower?.codeNumber || "",
        borrowerPhoneNumber: item.borrower?.phoneNumber || "",
        approverName: item.approver?.username || "",
        bookImageUrl: item.book?.imageUrl || "",
      };
    });

    return NextResponse.json(filterBorrows);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการดึงข้อมูลการยืม", error },
      { status: 500 }
    );
  }
}
