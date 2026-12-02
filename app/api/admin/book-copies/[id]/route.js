import db from "@/lib/db";
import { NextResponse } from "next/server";
import { normalizeCopyCode } from "@/lib/bookCopyFormat.mjs";
import { syncBookStockFromCopies } from "@/lib/bookCopies";

const ALLOWED_MANUAL_STATUSES = ["AVAILABLE", "DAMAGED", "LOST"];

export async function PATCH(request, { params: { id } }) {
  try {
    const { status, note, copyCode } = await request.json();

    const existing = await db.bookCopy.findUnique({
      where: { id },
      include: {
        borrows: {
          where: { isReturned: false },
          take: 1,
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { message: "ไม่พบรหัสหนังสือนี้" },
        { status: 404 }
      );
    }

    const updateData = {};

    if (typeof note === "string") {
      updateData.note = note.trim() || null;
    }

    if (copyCode !== undefined) {
      const normalized = normalizeCopyCode(copyCode);
      if (!normalized) {
        return NextResponse.json(
          { message: "รหัสหนังสือห้ามเป็นค่าว่าง" },
          { status: 400 }
        );
      }
      if (normalized !== existing.copyCode) {
        const duplicate = await db.bookCopy.findUnique({
          where: { copyCode: normalized },
        });
        if (duplicate) {
          return NextResponse.json(
            { message: `รหัสหนังสือ "${normalized}" ถูกใช้งานแล้ว` },
            { status: 409 }
          );
        }
        updateData.copyCode = normalized;
      }
    }

    if (status && status !== existing.status) {
      if (!ALLOWED_MANUAL_STATUSES.includes(status)) {
        return NextResponse.json(
          { message: "สถานะไม่ถูกต้อง (แก้ไขได้เฉพาะ AVAILABLE, DAMAGED, LOST)" },
          { status: 400 }
        );
      }
      if (existing.borrows.length > 0 || existing.status === "BORROWED") {
        return NextResponse.json(
          {
            message:
              "ไม่สามารถเปลี่ยนสถานะเล่มที่กำลังถูกยืมอยู่ได้ กรุณาทำรายการรับคืนก่อน",
          },
          { status: 400 }
        );
      }
      updateData.status = status;
    }

    const updated = await db.$transaction(async (tx) => {
      const copy = await tx.bookCopy.update({
        where: { id },
        data: updateData,
      });

      await syncBookStockFromCopies(tx, existing.bookId, { syncActive: true });
      return copy;
    });

    return NextResponse.json({
      data: updated,
      message: "อัปเดตข้อมูลเล่มหนังสือเรียบร้อย",
    });
  } catch (error) {
    console.error("PATCH_BOOK_COPY:", error);
    return NextResponse.json(
      { message: "ไม่สามารถอัปเดตข้อมูลเล่มหนังสือได้" },
      { status: 500 }
    );
  }
}
