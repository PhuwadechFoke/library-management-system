import db from "@/lib/db";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { isStaffRole } from "@/lib/userRoles";

export const dynamic = "force-dynamic";

export async function GET(request, { params: { id } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ message: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
    if (session.user.id !== id && !isStaffRole(session.user.role)) {
      return NextResponse.json({ message: "ไม่มีสิทธิ์ดูรายการจองนี้" }, { status: 403 });
    }
    const reservations = await db.reservation.findMany({
      where: { userId: id },
      orderBy: { createdAt: "desc" },
      include: {
        book: {
          select: {
            id: true,
            title: true,
            author: true,
            imageUrl: true,
            price: true,
          },
        },
      },
    });

    return NextResponse.json(reservations);
  } catch (error) {
    console.error("Error fetching user reservations:", error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการดึงข้อมูลการจอง", error: String(error) },
      { status: 500 }
    );
  }
}
