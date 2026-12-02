import db from "@/lib/db";
import { NextResponse } from "next/server";
import { normalizeCopyCode } from "@/lib/bookCopyFormat.mjs";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = normalizeCopyCode(searchParams.get("code") || "");

    if (!code) {
      return NextResponse.json(
        { message: "กรุณาระบุรหัสหนังสือ" },
        { status: 400 }
      );
    }

    const copy = await db.bookCopy.findUnique({
      where: { copyCode: code },
      include: {
        book: {
          include: {
            category: { select: { id: true, title: true } },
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
                phoneNumber: true,
              },
            },
          },
        },
      },
    });

    if (!copy) {
      return NextResponse.json(
        { message: `ไม่พบรหัสหนังสือ "${code}" ในระบบ` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ...copy,
      activeBorrow: copy.borrows?.[0] || null,
    });
  } catch (error) {
    console.error("LOOKUP_BOOK_COPY:", error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการค้นหารหัสหนังสือ" },
      { status: 500 }
    );
  }
}
