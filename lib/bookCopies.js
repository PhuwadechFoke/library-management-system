import { getBookAvailabilityStatus } from "@/lib/bookAvailability";
import {
  buildBookCopyBatch,
  calculateRemainingCopies,
  normalizeCopyCode,
  normalizeCopyCodePrefix,
  parseMainBookCodeSequence,
} from "@/lib/bookCopyFormat.mjs";

const COPY_CODE_LOCK_ID = 748291;

/**
 * Generate unique physical book copies inside an active Prisma transaction.
 */
export async function generateBookCopies(
  tx,
  { bookId, count, receiptId = null, note = null }
) {
  const total = Number.parseInt(count, 10) || 0;
  if (!bookId || total <= 0) {
    return [];
  }

  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${COPY_CODE_LOCK_ID})`;

  const book = await tx.book.findUnique({
    where: { id: bookId },
    select: {
      copyCodeSequence: true,
      lastCopySequence: true,
      category: { select: { copyCodePrefix: true } },
    },
  });
  if (!book) {
    throw new Error("ไม่พบหนังสือสำหรับสร้างรหัสเล่ม");
  }
  const prefix = normalizeCopyCodePrefix(book.category?.copyCodePrefix);
  if (!prefix) {
    throw new Error("กรุณากำหนดรหัสหมวดก่อนสร้างรหัสเล่ม");
  }
  if (!book.copyCodeSequence) {
    throw new Error("ไม่พบลำดับรหัสของหนังสือ กรุณาตรวจสอบข้อมูลหนังสือ");
  }

  const { _max: maxSequence } = await tx.bookCopy.aggregate({
    where: { bookId },
    _max: { copySequence: true },
  });
  const startSequence = Math.max(
    book.lastCopySequence || 0,
    maxSequence.copySequence || 0
  );
  await tx.book.update({
    where: { id: bookId },
    data: { lastCopySequence: startSequence + total },
  });
  const codes = buildBookCopyBatch({
    prefix,
    bookSequence: book.copyCodeSequence,
    startSequence,
    count: total,
  });

  await tx.bookCopy.createMany({
    data: codes.map((copyCode, index) => ({
      copyCode,
      copySequence: startSequence + index + 1,
      bookId,
      receiptId,
      status: "AVAILABLE",
      note,
    })),
  });

  return tx.bookCopy.findMany({
    where: {
      bookId,
      copySequence: {
        in: codes.map((_, index) => startSequence + index + 1),
      },
    },
    orderBy: { copySequence: "asc" },
    include: {
      book: {
        select: { id: true, title: true, callNumber: true, isbn: true },
      },
    },
  });
}

export async function allocateBookCodeSequence(tx, categoryId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${COPY_CODE_LOCK_ID})`;
  const { _max: maxSequence } = await tx.book.aggregate({
    where: { categoryId },
    _max: { copyCodeSequence: true },
  });
  return (maxSequence.copyCodeSequence || 0) + 1;
}

export async function resolveManualBookCodeSequence(
  tx,
  categoryId,
  mainBookCode
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${COPY_CODE_LOCK_ID})`;

  const category = await tx.category.findUnique({
    where: { id: categoryId },
    select: { copyCodePrefix: true },
  });
  if (!category) {
    throw new Error("ไม่พบหมวดหมู่ที่เลือก");
  }

  const sequence = parseMainBookCodeSequence(
    mainBookCode,
    category.copyCodePrefix
  );
  const existingBook = await tx.book.findFirst({
    where: { categoryId, copyCodeSequence: sequence },
    select: { id: true },
  });
  if (existingBook) {
    throw new Error("รหัสหนังสือหลักนี้ถูกใช้แล้วในหมวดหมู่นี้");
  }

  return sequence;
}

export async function recodeBookCopies(
  tx,
  { categoryId, bookId, copyCodePrefix }
) {
  const prefix = normalizeCopyCodePrefix(copyCodePrefix);
  if (!prefix) {
    throw new Error("กรุณากำหนดรหัสหมวดก่อนเปลี่ยนรหัสเล่ม");
  }

  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${COPY_CODE_LOCK_ID})`;

  if (bookId) {
    return tx.$executeRaw`
      UPDATE "BookCopy" AS copy
      SET "copyCode" =
        ${prefix}
        || LPAD(book."copyCodeSequence"::text, GREATEST(3, LENGTH(book."copyCodeSequence"::text)), '0')
        || '-'
        || LPAD(copy."copySequence"::text, GREATEST(3, LENGTH(copy."copySequence"::text)), '0')
      FROM "Book" AS book
      WHERE copy."bookId" = book."id"
        AND book."id" = ${bookId}
    `;
  }

  return tx.$executeRaw`
    UPDATE "BookCopy" AS copy
    SET "copyCode" =
      ${prefix}
      || LPAD(book."copyCodeSequence"::text, GREATEST(3, LENGTH(book."copyCodeSequence"::text)), '0')
      || '-'
      || LPAD(copy."copySequence"::text, GREATEST(3, LENGTH(copy."copySequence"::text)), '0')
    FROM "Book" AS book
    WHERE copy."bookId" = book."id"
      AND book."categoryId" = ${categoryId}
  `;
}

/**
 * Recompute Book.quantity, Book.remaining, and availabilityStatus from BookCopy + Reservation.
 */
export async function syncBookStockFromCopies(tx, bookId, { syncActive = false } = {}) {
  const [totalCopies, availableCopies, reservationCount] = await Promise.all([
    tx.bookCopy.count({ where: { bookId } }),
    tx.bookCopy.count({ where: { bookId, status: "AVAILABLE" } }),
    tx.reservation.count({ where: { bookId } }),
  ]);

  const remaining = calculateRemainingCopies({
    availableCount: availableCopies,
    reservationCount,
  });

  const data = {
    quantity: totalCopies,
    remaining,
    availabilityStatus: getBookAvailabilityStatus(remaining),
  };

  if (syncActive) {
    data.active = remaining > 0;
  }

  return tx.book.update({
    where: { id: bookId },
    data,
  });
}

/**
 * Claim a specific or next available BookCopy atomically as BORROWED.
 */
export async function acquireAvailableBookCopy(
  tx,
  { bookId, bookCopyId = null, copyCode = null }
) {
  let candidate = null;

  if (bookCopyId) {
    candidate = await tx.bookCopy.findUnique({ where: { id: bookCopyId } });
    if (!candidate) {
      throw new Error("ไม่พบรหัสหนังสือเล่มที่เลือก");
    }
    if (bookId && candidate.bookId !== bookId) {
      throw new Error("รหัสหนังสือเล่มที่เลือกไม่ตรงกับหนังสือเรื่องนี้");
    }
  } else if (copyCode) {
    const normalized = normalizeCopyCode(copyCode);
    candidate = await tx.bookCopy.findUnique({ where: { copyCode: normalized } });
    if (!candidate) {
      throw new Error(`ไม่พบรหัสหนังสือ "${normalized}" ในระบบ`);
    }
    if (bookId && candidate.bookId !== bookId) {
      throw new Error(`รหัสหนังสือ "${normalized}" ไม่ใช่เล่มของหนังสือเรื่องนี้`);
    }
  } else {
    candidate = await tx.bookCopy.findFirst({
      where: { bookId, status: "AVAILABLE" },
      orderBy: { copyCode: "asc" },
    });
    if (!candidate) {
      throw new Error("ไม่มีเล่มหนังสือที่พร้อมให้ยืมในสต็อก");
    }
  }

  if (candidate.status !== "AVAILABLE") {
    throw new Error(`หนังสือรหัส "${candidate.copyCode}" ไม่พร้อมให้ยืม (สถานะ: ${candidate.status})`);
  }

  const claimed = await tx.bookCopy.updateMany({
    where: { id: candidate.id, status: "AVAILABLE" },
    data: { status: "BORROWED" },
  });

  if (claimed.count === 0) {
    throw new Error(`หนังสือรหัส "${candidate.copyCode}" ถูกยืมไปแล้ว กรุณาเลือกเล่มอื่น`);
  }

  return candidate;
}
