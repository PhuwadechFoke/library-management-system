import db from "@/lib/db";
import { NextResponse } from "next/server";
import {
  allocateBookCodeSequence,
  generateBookCopies,
  syncBookStockFromCopies,
} from "@/lib/bookCopies";
import { generateSlug } from "@/lib/generateSlug";

export const dynamic = "force-dynamic";

async function resolveUniqueBookSlug(tx, title) {
  const base = generateSlug(title || "book") || `book-${Date.now().toString(36)}`;
  let candidate = base;
  let suffix = 1;
  while (await tx.book.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    suffix += 1;
    candidate = `${base}-${Date.now().toString(36)}-${suffix}`;
  }
  return candidate;
}

async function resolveCategoryForNewBook(tx, preferredCategoryId) {
  if (preferredCategoryId) {
    const found = await tx.category.findUnique({ where: { id: preferredCategoryId } });
    if (found) return found.id;
  }
  const firstCategory = await tx.category.findFirst({ orderBy: { createdAt: "asc" } });
  if (firstCategory) return firstCategory.id;

  const fallback = await tx.category.create({
    data: {
      title: "ทั่วไป",
      slug: `general-${Date.now().toString(36)}`,
    },
  });
  return fallback.id;
}

export async function GET() {
  try {
    const receipts = await db.bookReceipt.findMany({
      orderBy: { receivedAt: "desc" },
      include: {
        copies: {
          orderBy: { copyCode: "asc" },
          include: {
            book: {
              select: { id: true, title: true, callNumber: true, isbn: true },
            },
          },
        },
        order: {
          include: {
            items: {
              include: {
                newBookCategory: { select: { id: true, title: true } },
                book: {
                  select: {
                    id: true,
                    title: true,
                    author: true,
                    price: true,
                    imageUrl: true,
                    description: true,
                    isbn: true,
                    callNumber: true,
                    category: { select: { id: true, title: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    return NextResponse.json(receipts);
  } catch (error) {
    console.error("GET_RECEIPTS:", error);
    return NextResponse.json({ message: "ไม่สามารถดึงรายการรับเข้าได้" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { orderId, receivedById, note } = await request.json();
    if (!orderId || !receivedById) return NextResponse.json({ message: "ข้อมูลรับเข้าไม่ครบถ้วน" }, { status: 400 });
    const admin = await db.userProfile.findUnique({ where: { userId: receivedById } });
    if (!admin) return NextResponse.json({ message: "ไม่พบข้อมูลผู้รับเข้า" }, { status: 404 });

    const result = await db.$transaction(async (tx) => {
      const order = await tx.bookOrder.findUnique({ where: { id: orderId }, include: { items: true, receipt: true } });
      if (!order) throw new Error("ไม่พบใบสั่งซื้อ");
      if (order.receipt) throw new Error("ใบสั่งซื้อนี้ถูกรับเข้าแล้ว");
      if (order.status !== "CONFIRMED") throw new Error("รับเข้าได้เฉพาะใบสั่งซื้อที่ยืนยันแล้ว");

      const createdReceipt = await tx.bookReceipt.create({
        data: { orderId, receivedById, note: note?.trim() || null },
      });

      const generatedCopies = [];
      for (const item of order.items) {
        let targetBookId = item.bookId;

        if (!targetBookId) {
          const categoryId = await resolveCategoryForNewBook(tx, item.newBookCategoryId);
          const slug = await resolveUniqueBookSlug(tx, item.newBookTitle);
          const copyCodeSequence = await allocateBookCodeSequence(tx, categoryId);
          const createdBook = await tx.book.create({
            data: {
              title: item.newBookTitle || "หนังสือใหม่",
              slug,
              copyCodeSequence,
              author: item.newBookAuthor || "ไม่ระบุ",
              isbn: item.newBookIsbn || null,
              callNumber: item.newBookCallNumber || null,
              description: item.newBookDescription || null,
              price: item.unitPrice || 0,
              quantity: item.quantity,
              remaining: item.quantity,
              availabilityStatus: "AVAILABLE",
              active: true,
              imageUrl: "/library-reading.svg",
              imageUrls: ["/library-reading.svg"],
              categoryId,
            },
          });

          targetBookId = createdBook.id;

          await tx.bookOrderItem.update({
            where: { id: item.id },
            data: { bookId: createdBook.id },
          });

          await tx.activity.create({
            data: {
              type: "CREATE_BOOK",
              userProfileId: receivedById,
              bookId: createdBook.id,
            },
          });
        }

        const copies = await generateBookCopies(tx, {
          bookId: targetBookId,
          count: item.quantity,
          receiptId: createdReceipt.id,
          note: `รับเข้าจากใบสั่งซื้อ ${order.orderNumber}`,
        });
        generatedCopies.push(...copies);
        await syncBookStockFromCopies(tx, targetBookId, { syncActive: true });
      }

      await tx.bookOrder.update({ where: { id: orderId }, data: { status: "COMPLETED" } });

      return {
        receipt: createdReceipt,
        generatedCopies,
        orderNumber: order.orderNumber,
      };
    }, {
      maxWait: 10_000,
      timeout: 45_000,
    });

    return NextResponse.json(
      {
        data: result.receipt,
        generatedCopies: result.generatedCopies,
        orderNumber: result.orderNumber,
        message: `รับหนังสือเข้าสต็อกเรียบร้อย (สร้างรหัสหนังสือ ${result.generatedCopies.length} เล่ม)`,
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error.message || "ไม่สามารถรับหนังสือเข้าได้";
    const isValidationError =
      message.includes("รับเข้า") ||
      message.includes("ไม่พบใบ") ||
      message.includes("รหัสหมวด");
    return NextResponse.json({ message }, { status: isValidationError ? 400 : 500 });
  }
}