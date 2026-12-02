import db from "@/lib/db";
import { NextResponse } from "next/server";
import { normalizeCopyCodePrefix } from "@/lib/bookCopyFormat.mjs";
import { recodeBookCopies } from "@/lib/bookCopies";

export async function GET(request, { params: { id } }) {
  try {
    const existingCategory = await db.category.findUnique({
      where: {
        id,
      },
      include: {
        book: true,
      },
    });
    if (!existingCategory) {
      return NextResponse.json(
        {
          data: null,
          message: "ไม่พบหมวดหมู่นี้",
        },
        { status: 404 }
      );
    }
    return NextResponse.json(existingCategory);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการดึงข้อมูลหมวดหมู่", error },
      { status: 500 }
    );
  }
}
export async function DELETE(request, { params: { id } }) {
  try {
    const existingCategory = await db.category.findUnique({
      where: {
        id,
      },
    });

    if (!existingCategory) {
      return NextResponse.json(
        {
          data: null,
          message: "ไม่พบหมวดหมู่นี้",
        },
        { status: 404 }
      );
    }
    const booksInCategory = await db.book.findMany({
      where: {
        categoryId: id,
      },
    });

    if (booksInCategory.length > 0) {
      return NextResponse.json(
        {
          data: null,
          message: "ไม่สามารถลบหมวดหมู่นี้ได้ เนื่องจากมีหนังสือที่ใช้งานอยู่",
        },
        { status: 409 }
      );
    }
    const deletedCategory = await db.category.delete({
      where: {
        id,
      },
    });
    return NextResponse.json(deletedCategory);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการลบหมวดหมู่", error },
      { status: 500 }
    );
  }
}
export async function PUT(request, { params: { id } }) {
  try {
    const { title, slug, copyCodePrefix, imageUrl, description, adminId } =
      await request.json();
    const normalizedPrefix = normalizeCopyCodePrefix(copyCodePrefix);
    if (!normalizedPrefix) {
      return NextResponse.json(
        { message: "กรุณากรอกรหัสนำหน้าเป็นตัวอักษรภาษาอังกฤษ 1-4 ตัว" },
        { status: 400 }
      );
    }

    const existingCategory = await db.category.findUnique({
      where: {
        id,
      },
    });
    if (!existingCategory) {
      return NextResponse.json(
        {
          data: null,
          message: "ไม่พบหมวดหมู่นี้",
        },
        { status: 404 }
      );
    }
    const updateCategory = await db.$transaction(async (tx) => {
      const updatedCategory = await tx.category.update({
        where: { id },
        data: {
          title,
          slug,
          copyCodePrefix: normalizedPrefix,
          imageUrl,
          description,
        },
      });

      if (existingCategory.copyCodePrefix !== normalizedPrefix) {
        await recodeBookCopies(tx, {
          categoryId: id,
          copyCodePrefix: normalizedPrefix,
        });
      }

      await tx.activity.create({
        data: {
          type: "UPDATE_CATEGORY",
          categoryId: updatedCategory.id,
          userProfileId: adminId,
        },
      });
      return updatedCategory;
    }, {
      maxWait: 10_000,
      timeout: 45_000,
    });

    console.log("UPDATE_CATEGORY");

    return NextResponse.json(updateCategory);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      {
        message:
          error.code === "P2002"
            ? "รหัสนำหน้าหรือชื่อหมวดหมู่นี้ถูกใช้แล้ว"
            : "เกิดข้อผิดพลาดในการอัพเดทหมวดหมู่",
      },
      { status: error.code === "P2002" ? 409 : 500 }
    );
  }
}
