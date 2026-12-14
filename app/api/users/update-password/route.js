import { createHash } from "node:crypto";
import bcrypt from "bcrypt";
import db from "@/lib/db";
import { NextResponse } from "next/server";

export async function PUT(request) {
  try {
    const { password, token, id } = await request.json();
    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
      return NextResponse.json({ message: "รหัสผ่านต้องมีความยาว 8 ถึง 128 ตัวอักษร" }, { status: 400 });
    }
    if (typeof token !== "string" || !token || typeof id !== "string" || !id) {
      return NextResponse.json({ message: "ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุ" }, { status: 400 });
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const user = await db.user.findFirst({
      where: {
        id,
        passwordResetToken: tokenHash,
        passwordResetExpires: { gt: new Date() },
      },
      select: { id: true },
    });
    if (!user) {
      return NextResponse.json({ message: "ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุ" }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const updated = await db.user.updateMany({
      where: {
        id,
        passwordResetToken: tokenHash,
        passwordResetExpires: { gt: new Date() },
      },
      data: {
        password: hashedPassword,
        passwordResetToken: null,
        passwordResetExpires: null,
      },
    });
    if (updated.count !== 1) {
      return NextResponse.json({ message: "ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุ" }, { status: 400 });
    }

    return NextResponse.json({ message: "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว" });
  } catch (error) {
    console.error("Password reset failed:", error);
    return NextResponse.json({ message: "ไม่สามารถเปลี่ยนรหัสผ่านได้ในขณะนี้" }, { status: 500 });
  }
}
