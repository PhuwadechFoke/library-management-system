import db from "@/lib/db";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function generateOrderNumber() {
  const now = new Date();
  return `ORD-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${Math.floor(1000 + Math.random() * 9000)}`;
}

const ORDER_BOOK_SELECT = {
  id: true,
  title: true,
  slug: true,
  author: true,
  price: true,
  imageUrl: true,
  description: true,
  isbn: true,
  callNumber: true,
  quantity: true,
  remaining: true,
  availabilityStatus: true,
  category: {
    select: { id: true, title: true },
  },
};

const ORDER_ITEM_INCLUDE = {
  book: { select: ORDER_BOOK_SELECT },
  newBookCategory: { select: { id: true, title: true } },
};

export async function POST(request) {
  try {
    const { orderById, supplierName, supplierContact, note, items } = await request.json();
    if (!orderById || !supplierName?.trim() || !Array.isArray(items) || !items.length) return NextResponse.json({ message: "กรุณาระบุผู้จัดจำหน่ายและรายการหนังสืออย่างน้อย 1 รายการ" }, { status: 400 });
    const adminProfile = await db.userProfile.findUnique({ where: { userId: orderById } });
    if (!adminProfile) return NextResponse.json({ message: "ไม่พบข้อมูลผู้สร้างใบสั่งซื้อ" }, { status: 404 });

    const validatedItems = [];
    for (const item of items) {
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return NextResponse.json({ message: "จำนวนหนังสือต้องเป็นจำนวนเต็มตั้งแต่ 1 เล่มขึ้นไป" }, { status: 400 });
      }

      if (item.bookId) {
        const book = await db.book.findUnique({ where: { id: item.bookId } });
        if (!book) return NextResponse.json({ message: "ไม่พบหนังสือในรายการ" }, { status: 404 });
        const customPrice = item.unitPrice !== undefined && item.unitPrice !== "" ? Number(item.unitPrice) : book.price;
        const unitPrice = Number.isFinite(customPrice) && customPrice >= 0 ? Math.round(customPrice) : book.price;
        validatedItems.push({
          bookId: book.id,
          quantity,
          unitPrice,
          totalPrice: unitPrice * quantity,
        });
      } else {
        const title = String(item.newBookTitle || "").trim();
        if (!title) {
          return NextResponse.json({ message: "กรุณาเลือกหนังสือหรือพิมพ์ชื่อหนังสือใหม่" }, { status: 400 });
        }
        const parsedPrice = Number(item.unitPrice);
        if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
          return NextResponse.json({ message: `กรุณาระบุราคาต่อเล่มที่ถูกต้องสำหรับ "${title}"` }, { status: 400 });
        }
        const unitPrice = Math.round(parsedPrice);
        let categoryId = item.newBookCategoryId || null;
        if (categoryId) {
          const cat = await db.category.findUnique({ where: { id: categoryId } });
          if (!cat) categoryId = null;
        }
        validatedItems.push({
          bookId: null,
          newBookTitle: title,
          newBookAuthor: String(item.newBookAuthor || "").trim() || null,
          newBookIsbn: String(item.newBookIsbn || "").trim() || null,
          newBookCallNumber: String(item.newBookCallNumber || "").trim() || null,
          newBookCategoryId: categoryId,
          newBookDescription: String(item.newBookDescription || "").trim() || null,
          quantity,
          unitPrice,
          totalPrice: unitPrice * quantity,
        });
      }
    }

    let orderNumber;
    do { orderNumber = generateOrderNumber(); } while (await db.bookOrder.findUnique({ where: { orderNumber } }));
    const totalAmount = validatedItems.reduce((sum, item) => sum + item.totalPrice, 0);
    const order = await db.bookOrder.create({
      data: { orderNumber, orderById, supplierName: supplierName.trim(), supplierContact: supplierContact?.trim() || null, note: note?.trim() || null, totalAmount, items: { create: validatedItems } },
      include: { items: { include: ORDER_ITEM_INCLUDE } },
    });
    return NextResponse.json({ data: order, message: "สร้างใบสั่งซื้อเรียบร้อย" }, { status: 201 });
  } catch (error) {
    console.error("CREATE_BOOK_ORDER:", error);
    return NextResponse.json({ message: "เกิดข้อผิดพลาดในการสร้างใบสั่งซื้อ" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const orders = await db.bookOrder.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        items: { include: ORDER_ITEM_INCLUDE },
        receipt: {
          include: {
            _count: { select: { copies: true } },
          },
        },
      },
    });
    return NextResponse.json(orders);
  } catch (error) {
    console.error("GET_BOOK_ORDERS:", error);
    return NextResponse.json({ message: "ไม่สามารถดึงรายการสั่งซื้อได้" }, { status: 500 });
  }
}