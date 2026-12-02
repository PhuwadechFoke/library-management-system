import db from "@/lib/db";
import { NextResponse } from "next/server";
import { normalizeCopyCode } from "@/lib/bookCopyFormat.mjs";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const bookId = searchParams.get("bookId");
    const status = searchParams.get("status");
    const q = normalizeCopyCode(searchParams.get("q") || "");

    const where = {};
    if (bookId) where.bookId = bookId;
    if (status) where.status = status;
    if (q) {
      where.copyCode = {
        contains: q,
        mode: "insensitive",
      };
    }

    const copies = await db.bookCopy.findMany({
      where,
      orderBy: { copyCode: "asc" },
      include: {
        book: {
          select: {
            id: true,
            title: true,
            author: true,
            isbn: true,
            callNumber: true,
            imageUrl: true,
          },
        },
        receipt: {
          include: {
            order: {
              select: { id: true, orderNumber: true, supplierName: true },
            },
          },
        },
        borrows: {
          where: { isReturned: false },
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            borrower: {
              select: {
                userId: true,
                prefix: true,
                fullName: true,
                codeNumber: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(copies);
  } catch (error) {
    console.error("GET_BOOK_COPIES:", error);
    return NextResponse.json(
      { message: "ไม่สามารถดึงข้อมูลรหัสเล่มหนังสือได้" },
      { status: 500 }
    );
  }
}
