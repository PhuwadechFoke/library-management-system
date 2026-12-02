import db from "@/lib/db";
import { NextResponse } from "next/server";
import { createNotification } from "@/lib/notifications";
import { acquireAvailableBookCopy, syncBookStockFromCopies } from "@/lib/bookCopies";

// ตั้งค่า origin ของ frontend ที่อนุญาตให้เรียก API นี้ได้
const corsHeaders = {
  "Access-Control-Allow-Origin": "*", // ทดสอบผ่านก่อนด้วย * แล้วค่อยเปลี่ยนเป็น URL frontend จริงทีหลัง
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

// ตอบ preflight request
export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function POST(request) {
  try {
    const {
      bookId,
      bookCopyId,
      copyCode,
      borrowerId,
      approverId,
      borrowDate,
      dueDate,
      numberOfDays,
    } = await request.json();

    let resolvedBookId = bookId;
    if (!resolvedBookId && bookCopyId) {
      const found = await db.bookCopy.findUnique({ where: { id: bookCopyId }, select: { bookId: true } });
      resolvedBookId = found?.bookId;
    }

    // ค้นหาหนังสือที่ต้องการยืม
    const book = resolvedBookId
      ? await db.book.findUnique({ where: { id: resolvedBookId } })
      : null;

    if (!book) {
      return NextResponse.json(
        { message: "ไม่พบหนังสือที่ต้องการยืม" },
        { status: 404, headers: corsHeaders }
      );
    }

    // ตรวจสอบว่าหนังสือมีจำนวนคงเหลือเพียงพอหรือไม่
    if (book.remaining <= 0) {
      return NextResponse.json(
        { message: "หนังสือหมดสต็อก" },
        { status: 400, headers: corsHeaders }
      );
    }

    const borrowRecord = await db.$transaction(async (tx) => {
      const currentBook = await tx.book.findUnique({
        where: { id: book.id },
        select: { remaining: true },
      });
      if (!currentBook || currentBook.remaining <= 0) {
        throw new Error("หนังสือหมดสต็อก");
      }

      const claimedCopy = await acquireAvailableBookCopy(tx, {
        bookId: book.id,
        bookCopyId,
        copyCode,
      });

      const createdBorrow = await tx.borrow.create({
        data: {
          bookId: book.id,
          bookCopyId: claimedCopy.id,
          borrowerId,
          approverId,
          borrowDate,
          dueDate,
          numberOfDays: parseInt(numberOfDays, 10) || 1,
        },
        include: {
          bookCopy: { select: { id: true, copyCode: true, status: true } },
        },
      });

      await syncBookStockFromCopies(tx, book.id, { syncActive: true });

      await tx.activity.create({
        data: {
          type: "CREATE_BORROW",
          userProfileId: approverId,
          bookId: createdBorrow.bookId,
        },
      });

      return createdBorrow;
    });

    // ส่ง in-app notification ให้ผู้ยืม
    // borrowerId คือ UserProfile.userId ซึ่งตรงกับ User.id ด้วย
    const copyLabel = borrowRecord.bookCopy?.copyCode
      ? ` (รหัสเล่ม: ${borrowRecord.bookCopy.copyCode})`
      : "";
    await createNotification(db, {
      userId: borrowerId,
      title: `📚 อนุมัติการยืมหนังสือแล้ว`,
      message: `"${book.title}"${copyLabel} ได้รับการอนุมัติแล้ว กำหนดคืนวันที่ ${new Date(dueDate).toLocaleDateString("th-TH", { dateStyle: "long" })}`,
      link: "/books/my-books",
    });

    console.log("CREATE_BORROW");
    return NextResponse.json(borrowRecord, { headers: corsHeaders });
  } catch (error) {
    console.log(error);
    const isClientError =
      error.message === "หนังสือหมดสต็อก" ||
      error.message?.includes("รหัสหนังสือ") ||
      error.message?.includes("ไม่มีเล่มหนังสือ");
    return NextResponse.json(
      { message: isClientError ? error.message : "เกิดข้อผิดพลาดในการยืมหนังสือ", error },
      { status: isClientError ? 400 : 500, headers: corsHeaders }
    );
  }
}

// api/admin/books
export async function GET(request) {
  try {
    const borrows = await db.borrow.findMany({
      orderBy: {
        createdAt: "desc",
      },
      include: {
        book: true,
        bookCopy: {
          select: { id: true, copyCode: true, status: true },
        },
        borrower: true,
        approver: true,
        returnApprover: true,
      },
    });

    const filterBorrows = borrows.map((item) => {
      return {
        ...item,
        bookTitle: item.book?.title || "",
        bookCopyCode: item.bookCopy?.copyCode || "",
        borrowerName: `${item.borrower?.prefix || ""} ${item.borrower?.fullName || ""}`.trim(),
        borrowerProfileImage: item.borrower?.profileImage || "",
        borrowerEducation: `${item.borrower?.educationLevel || ""} ${
          item.borrower?.educationYear || ""
        }`.trim(),
        borrowerCodeNumber: item.borrower?.codeNumber || "",
        borrowerPhoneNumber: item.borrower?.phoneNumber || "",
        approverName: item.approver?.username || "",
      };
    });

    return NextResponse.json(filterBorrows, { headers: corsHeaders });
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการดึงข้อมูลการยืม", error },
      { status: 500, headers: corsHeaders }
    );
  }
}