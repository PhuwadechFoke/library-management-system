import db from "@/lib/db";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const count = await db.bookOrder.count({
      where: {
        status: "CONFIRMED",
        receipt: { is: null },
      },
    });

    return NextResponse.json({ count });
  } catch (error) {
    console.error("GET_PENDING_BOOK_RECEIPT_COUNT:", error);
    return NextResponse.json(
      { message: "ไม่สามารถดึงจำนวนรายการหนังสือที่รอรับเข้าได้" },
      { status: 500 }
    );
  }
}
