import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import db from "@/lib/db";
import { render } from "@react-email/render";
import nodemailer from "nodemailer";
import EmailTemplate from "@/components/ui/email-template";
import { nameWebsite } from "@/lib/nameWebsite";
export async function PUT(request) {
  try {
    //extract the data
    const { email } = await request.json();
    //Check if the user Already exists in the db
    const existingUser = await db.user.findUnique({
      where: {
        email,
      },
    });
    const genericResponse = NextResponse.json({
      data: null,
      message: "หากอีเมลนี้มีบัญชีที่ยืนยันแล้ว ระบบจะส่งลิงก์รีเซ็ตรหัสผ่านให้",
    }, { status: 200 });
    if (!existingUser || !existingUser.emailVerified) return genericResponse;

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await db.user.update({
      where: { id: existingUser.id },
      data: {
        passwordResetToken: tokenHash,
        passwordResetExpires: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    const userId = existingUser.id;
    const subject = `คุณได้เปลี่ยนรหัสผ่านใหม่ในเว็บเซ็บของ ${nameWebsite} โปรดยืนยันบัญชีของคุณ`;
    const linkText = "เปลี่ยนรหัสผ่านของคุณ";
    const description = "โปรดยืนยันรหัสผ่านใหม่ของคุณ";
    const name = existingUser.name;
    const redirectUrl = new URL(
      `/reset-password?token=${encodeURIComponent(token)}&id=${encodeURIComponent(userId)}`,
      request.url
    ).toString();

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.NODEMAILER_USER,
        pass: process.env.NODEMAILER_PASSWORD,
      },
    });

    const emailHtml = render(
      EmailTemplate({ name, redirectUrl, linkText, subject, description })
    );

    const options = {
      from: ` ${nameWebsite} <${process.env.NODEMAILER_USER}>`,
      to: email,
      subject: subject,
      html: emailHtml,
      headers: {
        "X-Priority": "1",
        "X-MSMail-Priority": "High",
        Importance: "High",
      },
    };

    await new Promise((resolve, reject) => {
      transporter.sendMail(options, (err, info) => {
        if (err) {
          console.error(err);
          reject(err);
        } else {
          resolve(info);
        }
      });
    });

    return genericResponse;
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      {
        error,
        message: "Server Error: Something went wrong",
      },
      { status: 500 }
    );
  }
}
