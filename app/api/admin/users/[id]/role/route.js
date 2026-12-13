import db from "@/lib/db";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";

export async function PATCH(request, { params: { id } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { message: "กรุณาเข้าสู่ระบบ" },
        { status: 401 }
      );
    }
    const actor = await db.user.findUnique({
      where: { id: session.user.id },
      select: { role: true },
    });
    if (actor?.role !== "ADMIN") {
      return NextResponse.json(
        { message: "เฉพาะผู้ดูแลระบบเท่านั้นที่จัดการสิทธิ์ได้" },
        { status: 403 }
      );
    }

    // Safely parse JSON body
    let body = {};
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "รูปแบบข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const { role } = body;

    // Validate role value
    if (!role || !["ADMIN", "LIBRARIAN", "USER"].includes(role)) {
      return NextResponse.json(
        { message: "บทบาทไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    // Check if user exists by User.id or UserProfile.id / UserProfile.userId
    let targetUser = await db.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    });

    if (!targetUser) {
      const profile = await db.userProfile.findFirst({
        where: {
          OR: [{ id }, { userId: id }],
        },
        select: { userId: true },
      });
      if (profile?.userId) {
        targetUser = await db.user.findUnique({
          where: { id: profile.userId },
          select: { id: true, role: true },
        });
      }
    }

    if (!targetUser) {
      return NextResponse.json(
        { message: "ไม่พบผู้ใช้งานนี้" },
        { status: 404 }
      );
    }

    // Prevent admin from changing their own role
    if (session.user.id === targetUser.id) {
      return NextResponse.json(
        { message: "ไม่สามารถเปลี่ยนบทบาทของตัวเองได้" },
        { status: 409 }
      );
    }

    // Update the user's role
    const updatedUser = await db.user.update({
      where: { id: targetUser.id },
      data: { role },
      select: { id: true, role: true },
    });

    return NextResponse.json({
      message: "เปลี่ยนบทบาทสำเร็จ",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Failed to change user role:", error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการเปลี่ยนบทบาท" },
      { status: 500 }
    );
  }
}
