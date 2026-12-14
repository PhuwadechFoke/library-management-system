import db from "@/lib/db";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { isStaffRole } from "@/lib/userRoles";
export const fetchCache = "force-no-store";
export const revalidate = 0;

export async function GET(request, { params: { id } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ message: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
    if (session.user.id !== id && !isStaffRole(session.user.role)) {
      return NextResponse.json({ message: "ไม่มีสิทธิ์ดูข้อมูลผู้ใช้งานนี้" }, { status: 403 });
    }
    const userProfile = await db.userProfile.findUnique({
      where: {
        userId: id,
      },
      include: {
        activities: true,
      },
    });
    if (!userProfile) {
      return NextResponse.json(
        {
          data: null,
          message: "ไม่พบโปรไฟล์ผู้ใช้งาน",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(userProfile, {
      status: 200,
      headers: {
        "Cache-Control":
          "no-store, no-cache, must-revalidate, proxy-revalidate",
        "CDN-Cache-Control": "no-store",
        "Vercel-CDN-Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการดึงข้อมูลโปรไฟล์ผู้ใช้งาน", error },
      { status: 500 }
    );
  }
}
export async function PUT(request, { params: { id } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ message: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
    if (session.user.id !== id) {
      return NextResponse.json({ message: "ไม่มีสิทธิ์แก้ไขข้อมูลผู้ใช้งานนี้" }, { status: 403 });
    }
    const {
      username,
      emailAddress,
      prefix,
      fullName,
      codeNumber,
      phoneNumber,
      educationLevel,
      educationYear,
      branch,
      description = "",
      profileImage = "",
    } = await request.json();

    const userProfile = await db.userProfile.findUnique({
      where: {
        userId: id,
      },
    });
    if (!userProfile) {
      return NextResponse.json(
        {
          data: null,
          message: "ไม่พบโปรไฟล์ผู้ใช้งาน",
        },
        { status: 409 }
      );
    }
    const updatedUserProfile = await db.userProfile.update({
      where: {
        userId: id,
      },
      data: {
        username,
        emailAddress,
        prefix,
        fullName,
        codeNumber,
        phoneNumber,
        educationLevel,
        educationYear,
        branch,
        description,
        profileImage,
      },
    });
    const updateUser = await db.user.update({
      where: {
        id: id,
      },
      data: {
        username,
        email: emailAddress,
      },
    });
    console.log(updateUser);
    return NextResponse.json(updatedUserProfile);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการอัพเดทโปรไฟลผู้ใช้งาน", error },
      { status: 500 }
    );
  }
}
