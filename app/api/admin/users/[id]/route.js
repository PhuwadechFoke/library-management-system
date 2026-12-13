import db from "@/lib/db";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { randomUUID } from "node:crypto";
import { syncBookAvailabilityStatus } from "@/lib/bookAvailability";
import { isStaffRole } from "@/lib/userRoles";

export async function PUT(request, { params: { id } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
    }
    if (!isStaffRole(session.user.role)) {
      return NextResponse.json({ message: "ไม่มีสิทธิ์แก้ไขข้อมูลผู้ใช้งาน" }, { status: 403 });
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
      description,
      profileImage,
      role,
    } = await request.json();
    const normalizedUsername = typeof username === "string" ? username.trim() : "";
    const normalizedEmail = typeof emailAddress === "string" ? emailAddress.trim() : "";

    if (!normalizedUsername || !normalizedEmail) {
      return NextResponse.json(
        { message: "กรุณาระบุชื่อผู้ใช้และอีเมล" },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json({ message: "รูปแบบอีเมลไม่ถูกต้อง" }, { status: 400 });
    }

    let existingProfile = await db.userProfile.findUnique({
      where: { userId: id },
      select: { userId: true },
    });
    let targetUserId = id;

    if (!existingProfile) {
      existingProfile = await db.userProfile.findUnique({
        where: { id },
        select: { userId: true },
      });
      if (existingProfile) {
        targetUserId = existingProfile.userId;
      }
    }

    if (!existingProfile) {
      return NextResponse.json({ message: "ไม่พบผู้ใช้งานนี้" }, { status: 404 });
    }

    const emailOwner = await db.user.findFirst({
      where: { email: normalizedEmail, id: { not: targetUserId } },
      select: { id: true },
    });
    if (emailOwner) {
      return NextResponse.json(
        { message: "อีเมลนี้ถูกใช้งานแล้ว" },
        { status: 409 }
      );
    }

    const optionalProfileFields = {
      prefix,
      fullName,
      codeNumber,
      phoneNumber,
      educationLevel,
      educationYear,
      branch,
      description,
      profileImage,
    };
    if (
      Object.values(optionalProfileFields).some(
        (value) => value !== undefined && value !== null && typeof value !== "string"
      )
    ) {
      return NextResponse.json(
        { message: "ข้อมูลผู้ใช้งานไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const updatedProfile = await db.$transaction(async (tx) => {
      const userData = { username: normalizedUsername, email: normalizedEmail };
      if (
        role &&
        ["ADMIN", "LIBRARIAN", "USER"].includes(role) &&
        session.user.role === "ADMIN" &&
        session.user.id !== targetUserId
      ) {
        userData.role = role;
      }

      await tx.user.update({
        where: { id: targetUserId },
        data: userData,
      });

      return tx.userProfile.update({
        where: { userId: targetUserId },
        data: {
          username: normalizedUsername,
          emailAddress: normalizedEmail,
          ...optionalProfileFields,
        },
        include: {
          user: { select: { id: true, role: true } },
        },
      });
    });

    return NextResponse.json(updatedProfile);
  } catch (error) {
    if (error?.code === "P2002") {
      return NextResponse.json(
        { message: "อีเมลหรือชื่อผู้ใช้นี้ถูกใช้งานแล้ว" },
        { status: 409 }
      );
    }
    console.error("Failed to update user:", error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการอัพเดทผู้ใช้งาน" },
      { status: 500 }
    );
  }
}

export async function GET(request, { params: { id } }) {
  try {
    let userProfile = await db.userProfile.findUnique({
      where: {
        userId: id,
      },
      include: {
        user: { select: { id: true, role: true, email: true, username: true } },
      },
    });

    if (!userProfile) {
      userProfile = await db.userProfile.findUnique({
        where: { id },
        include: {
          user: { select: { id: true, role: true, email: true, username: true } },
        },
      });
    }

    if (!userProfile) {
      return NextResponse.json(
        { message: "ไม่พบผู้ใช้งานนี้" },
        { status: 404 }
      );
    }

    return NextResponse.json(userProfile);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการดึงข้อมูลผู้ใช้", error },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params: { id } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
    }
    if (!isStaffRole(session.user.role)) {
      return NextResponse.json({ message: "ไม่มีสิทธิ์ลบผู้ใช้งาน" }, { status: 403 });
    }
    if (session.user.id === id) {
      return NextResponse.json(
        { message: "ไม่สามารถลบบัญชีที่กำลังเข้าสู่ระบบได้" },
        { status: 409 }
      );
    }

    const user = await db.user.findUnique({
      where: { id },
      select: { id: true, role: true, email: true },
    });
    if (!user) {
      return NextResponse.json({ message: "ไม่พบผู้ใช้งานนี้" }, { status: 404 });
    }
    if (user.role !== "USER") {
      return NextResponse.json(
        { message: "ไม่สามารถลบบัญชีผู้ดูแลระบบได้" },
        { status: 409 }
      );
    }
    if (user.email === null) {
      return NextResponse.json(
        { message: "บัญชีผู้ใช้นี้ถูกลบแล้ว" },
        { status: 409 }
      );
    }

    let hasHistory = false;
    await db.$transaction(async (tx) => {
      const [borrow, activity] = await Promise.all([
        tx.borrow.findFirst({
          where: {
            OR: [
              { borrowerId: id },
              { approverId: id },
              { returnApproverId: id },
            ],
          },
          select: { id: true },
        }),
        tx.activity.findFirst({
          where: { userProfileId: id },
          select: { id: true },
        }),
      ]);
      hasHistory = Boolean(borrow || activity);

      const reservations = await tx.reservation.groupBy({
        by: ["bookId"],
        where: { userId: id },
        _count: { _all: true },
      });

      await Promise.all(
        reservations.map(async ({ bookId, _count }) => {
          await tx.book.update({
            where: { id: bookId },
            data: { remaining: { increment: _count._all } },
          });
          await syncBookAvailabilityStatus(tx, bookId);
        })
      );

      await tx.reservation.deleteMany({ where: { userId: id } });
      await tx.favoriteBook.deleteMany({ where: { userId: id } });

      if (hasHistory) {
        await tx.notification.deleteMany({ where: { userId: id } });
        await tx.user.update({
          where: { id },
          data: {
            email: null,
            password: randomUUID(),
            emailVerified: false,
            verificationToken: null,
            lastUsedVerificationToken: null,
          },
        });
      } else {
        await tx.user.delete({ where: { id } });
      }
    });

    return NextResponse.json({
      message: hasHistory
        ? "ลบข้อมูลส่วนตัวแล้ว และเก็บประวัติการยืมไว้"
        : "ลบผู้ใช้งานสำเร็จ",
    });
  } catch (error) {
    console.error("Failed to delete user:", error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการลบผู้ใช้งาน" },
      { status: 500 }
    );
  }
}
