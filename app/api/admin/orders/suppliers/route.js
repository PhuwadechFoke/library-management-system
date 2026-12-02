import db from "@/lib/db";
import { NextResponse } from "next/server";
import { aggregateFrequentSuppliers } from "@/lib/orderHelpers.mjs";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const orders = await db.bookOrder.findMany({
      where: {
        status: { not: "CANCELLED" },
      },
      select: {
        supplierName: true,
        supplierContact: true,
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const suppliers = aggregateFrequentSuppliers(orders, 12);
    return NextResponse.json(suppliers);
  } catch (error) {
    console.error("GET_FREQUENT_SUPPLIERS:", error);
    return NextResponse.json(
      { message: "ไม่สามารถดึงรายชื่อร้านหนังสือได้" },
      { status: 500 }
    );
  }
}
