import db from "@/lib/db";
import { NextResponse } from "next/server";
import { getBookAvailabilityStatus } from "@/lib/bookAvailability";
import {
  allocateBookCodeSequence,
  generateBookCopies,
  recodeBookCopies,
  syncBookStockFromCopies,
} from "@/lib/bookCopies";

export const dynamic = "force-dynamic";

export async function GET(request, { params: { id } }) {
  try {
    const existingBook = await db.book.findUnique({
      where: {
        id,
      },
      include: {
        category: {
          select: { id: true, title: true },
        },
        copies: {
          orderBy: { copyCode: "asc" },
          include: {
            receipt: {
              include: {
                order: {
                  select: { id: true, orderNumber: true, supplierName: true },
                },
              },
            },
            borrows: {
              where: { isReturned: false },
              orderBy: { createdAt: "desc" },
              take: 1,
              include: {
                borrower: {
                  select: {
                    userId: true,
                    prefix: true,
                    fullName: true,
                    codeNumber: true,
                  },
                },
              },
            },
          },
        },
        activities: true,
      },
    });
    if (!existingBook) {
      return NextResponse.json(
        {
          data: null,
          message: "ไม่พบหนังสือนี้",
        },
        { status: 404 }
      );
    }
    return NextResponse.json(existingBook, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการดึงข้อมูลหนังสือ", error },
      { status: 500 }
    );
  }
}

// 🛠️ [แก้ไขฟังก์ชัน DELETE] ตรวจสอบสิทธิ์การลบเพื่อป้องกันระบบประวัติการยืมแครชพัง
export async function DELETE(request, { params: { id } }) {
  try {
    const existingBook = await db.book.findUnique({
      where: {
        id,
      },
    });

    if (!existingBook) {
      return NextResponse.json(
        { data: null, message: "ไม่พบหนังสือนี้ในระบบ" },
        { status: 404 }
      );
    }

    // 1. เช็คว่ามีรายการยืมที่ "ยังไม่ได้คืน" (สถานะไม่ใช่ RETURNED หรือเทียบเท่าตามระบบของคุณ) ค้างอยู่หรือไม่
    const activeBorrows = await db.borrow.findFirst({
      where: {
        bookId: id,
        status: {
          not: "RETURNED" // ปรับคำให้ตรงกับ Enum สถานะการคืนเงิน/คืนหนังสือของคุณจริง ๆ เช่น "RETURNED"
        }
      },
    });

    if (activeBorrows) {
      return NextResponse.json(
        { 
          message: "ไม่สามารถลบหนังสือเล่มนี้ได้ เนื่องจากมีนักศึกษากำลังยืมใช้งานและยังไม่ได้นำมาคืน" 
        },
        { status: 400 }
      );
    }

    // 2. ถ้าไม่มีคนค้างส่งคืน ค่อยทำการลบข้อมูลออกจากระบบอย่างปลอดภัย
    const deletedBook = await db.book.delete({
      where: {
        id,
      },
    });

    return NextResponse.json(deletedBook);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการลบหนังสือ มีข้อมูลที่เชื่อมโยงกันอยู่", error },
      { status: 500 }
    );
  }
}

export async function PUT(request, { params: { id } }) {
  try {
    const {
      title,
      slug,
      isbn,
      callNumber,
      price,
      quantity,
      remaining,
      author,
      imageUrls,
      description,
      categoryId,
      adminId,
    } = await request.json();

    const existingBook = await db.book.findUnique({
      where: {
        id,
      },
      include: {
        category: { select: { copyCodePrefix: true } },
        copies: { orderBy: { copySequence: "desc" } },
      },
    });
    if (!existingBook) {
      return NextResponse.json(
        {
          data: null,
          message: "ไม่พบหนังสือนี้",
        },
        { status: 404 }
      );
    }

    const targetQuantity = Math.max(0, parseInt(quantity, 10) || 0);
    const currentCopiesCount = existingBook.copies.length;

    const updateBook = await db.$transaction(async (tx) => {
      const categoryChanged = categoryId !== existingBook.categoryId;
      let copyCodeSequence = existingBook.copyCodeSequence;

      if (categoryChanged) {
        const newCategory = await tx.category.findUnique({
          where: { id: categoryId },
          select: { copyCodePrefix: true },
        });
        if (!newCategory?.copyCodePrefix) {
          throw new Error("กรุณากำหนดรหัสหมวดก่อนย้ายหนังสือ");
        }

        copyCodeSequence = await allocateBookCodeSequence(tx, categoryId);
        await tx.book.update({
          where: { id },
          data: { categoryId, copyCodeSequence },
        });
        await recodeBookCopies(tx, {
          bookId: id,
          copyCodePrefix: newCategory.copyCodePrefix,
        });
      }

      if (targetQuantity > currentCopiesCount) {
        await generateBookCopies(tx, {
          bookId: id,
          count: targetQuantity - currentCopiesCount,
        });
      } else if (targetQuantity < currentCopiesCount) {
        const excessCount = currentCopiesCount - targetQuantity;
        const removableCopies = existingBook.copies
          .filter((c) => c.status === "AVAILABLE")
          .slice(0, excessCount);

        if (removableCopies.length < excessCount) {
          throw new Error(
            "ไม่สามารถลดจำนวนหนังสือต่ำกว่าจำนวนเล่มที่กำลังถูกยืมหรือบันทึกสถานะอื่นอยู่ได้"
          );
        }

        await tx.bookCopy.deleteMany({
          where: { id: { in: removableCopies.map((c) => c.id) } },
        });
      }

      const updatedRemaining = Math.max(0, parseInt(remaining, 10) || 0);
      await tx.book.update({
        where: {
          id,
        },
        data: {
          title,
          slug,
          isbn: isbn?.trim() || null,
          callNumber: callNumber?.trim() || null,
          price: parseInt(price, 10) || 0,
          quantity: targetQuantity,
          remaining: updatedRemaining,
          availabilityStatus: getBookAvailabilityStatus(updatedRemaining),
          author,
          imageUrl: imageUrls?.[0] || existingBook.imageUrl,
          imageUrls,
          description,
          categoryId,
          copyCodeSequence,
        },
      });

      const synced = await syncBookStockFromCopies(tx, id);

      if (adminId) {
        await tx.activity.create({
          data: {
            type: "UPDATE_BOOK",
            bookId: id,
            userProfileId: adminId,
          },
        });
      }

      return synced;
    }, {
      maxWait: 10_000,
      timeout: 45_000,
    });

    console.log("UPDATE_BOOK");
    return NextResponse.json(updateBook, { status: 200 });
  } catch (error) {
    console.log(error);
    const isValidationError =
      error.message?.includes("ไม่สามารถลดจำนวนหนังสือ") ||
      error.message?.includes("กรุณากำหนดรหัสหมวด");
    return NextResponse.json(
      {
        message: isValidationError
          ? error.message
          : "เกิดข้อผิดพลาดในการอัพเดทหนังสือ",
        error: error.message,
      },
      { status: isValidationError ? 400 : 500 }
    );
  }
}