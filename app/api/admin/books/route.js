import db from "@/lib/db";
import { NextResponse } from "next/server";
import { getBookAvailabilityStatus } from "@/lib/bookAvailability";
import {
  generateBookCopies,
  resolveManualBookCodeSequence,
  syncBookStockFromCopies,
} from "@/lib/bookCopies";

export async function POST(request) {
  try {
    const {
      title,
      slug,
      isbn,
      callNumber,
      mainBookCode,
      price,
      quantity,
      author,
      imageUrls,
      description,
      categoryId,
      adminId,
    } = await request.json();

    const parsedQuantity = Math.max(0, parseInt(quantity, 10) || 0);
    const parsedPrice = Math.max(0, parseInt(price, 10) || 0);

    const existingBook = await db.book.findUnique({
      where: {
        slug,
      },
    });
    if (existingBook) {
      return NextResponse.json(
        {
          data: null,
          message: "มีหนังสือนี้อยู่แล้ว",
        },
        { status: 409 }
      );
    }

    const res = await db.$transaction(async (tx) => {
      const copyCodeSequence = await resolveManualBookCodeSequence(
        tx,
        categoryId,
        mainBookCode
      );
      const createdBook = await tx.book.create({
        data: {
          title,
          slug,
          copyCodeSequence,
          isbn: isbn?.trim() || null,
          callNumber: callNumber?.trim() || null,
          price: parsedPrice,
          quantity: parsedQuantity,
          remaining: parsedQuantity,
          availabilityStatus: getBookAvailabilityStatus(parsedQuantity),
          author,
          imageUrls,
          imageUrl: imageUrls?.[0] || null,
          description,
          categoryId,
        },
      });

      if (parsedQuantity > 0) {
        await generateBookCopies(tx, {
          bookId: createdBook.id,
          count: parsedQuantity,
        });
        await syncBookStockFromCopies(tx, createdBook.id, { syncActive: true });
      }

      if (adminId) {
        await tx.activity.create({
          data: {
            type: "CREATE_BOOK",
            userProfileId: adminId,
            bookId: createdBook.id,
          },
        });
      }

      return tx.book.findUnique({
        where: { id: createdBook.id },
        include: {
          copies: { orderBy: { copyCode: "asc" } },
          category: { select: { id: true, title: true } },
        },
      });
    }, {
      maxWait: 10_000,
      timeout: 45_000,
    });

    console.log("CREATE_BOOK");
    return NextResponse.json(res);
  } catch (error) {
    console.log(error);
    const message = error.message || "";
    const isValidationError =
      message.includes("รหัสหมวด") ||
      message.includes("รหัสนำหน้า") ||
      message.includes("รหัสหนังสือหลัก") ||
      message.includes("ไม่พบหมวดหมู่");
    const isConflict =
      message.includes("รหัสหนังสือหลักนี้ถูกใช้แล้ว") || error.code === "P2002";
    const responseMessage =
      error.code === "P2002"
        ? "รหัสหนังสือหลักหรือหนังสือนี้ถูกใช้แล้ว"
        : isValidationError || isConflict
          ? message
          : "เกิดข้อผิดพลาดในการสร้างหนังสือ";
    return NextResponse.json(
      { message: responseMessage },
      { status: isConflict ? 409 : isValidationError ? 400 : 500 }
    );
  }
}
// api/admin/books
export async function GET(request) {
  try {
    const books = await db.book.findMany({
      orderBy: {
        createdAt: "desc",
      },
      include: {
        category: {
          select: { id: true, title: true },
        },
        _count: {
          select: { copies: true },
        },
        activities: {
          include: {
            userProfile: true,
          },
        },
      },
    });
    const filterBooks = books.map((item) => {
      const creatorActivity = item.activities.find(
        (activity) => activity.type === "CREATE_BOOK"
      );
      const updaterActivity = item.activities
        .filter((activity) => activity.type === "UPDATE_BOOK")
        .sort((a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt))[0];

      return {
        ...item,
        categoryTitle: item.category?.title || "",
        copiesCount: item._count?.copies ?? item.quantity ?? 0,
        creator: creatorActivity?.userProfile?.username || null,
        updater: updaterActivity?.userProfile?.username || null,
      };
    });

    return NextResponse.json(filterBooks);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการดึงข้อมูลหนังสือ", error },
      { status: 500 }
    );
  }
}
