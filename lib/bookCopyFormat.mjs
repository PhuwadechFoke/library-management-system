export const BOOK_COPY_STATUS_META = {
  AVAILABLE: {
    label: "พร้อมให้ยืม",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  BORROWED: {
    label: "กำลังถูกยืม",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  DAMAGED: {
    label: "ชำรุด",
    className: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300",
  },
  LOST: {
    label: "สูญหาย",
    className: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
  },
};

export function normalizeCopyCode(code) {
  return String(code ?? "").trim().toUpperCase();
}

export function normalizeCopyCodePrefix(prefix) {
  const normalized = String(prefix ?? "").trim().toUpperCase();
  return /^[A-Z]{1,4}$/.test(normalized) ? normalized : "";
}

export function parseMainBookCodeSequence(mainBookCode, prefix) {
  const normalizedPrefix = normalizeCopyCodePrefix(prefix);
  if (!normalizedPrefix) {
    throw new Error("กรุณากำหนดรหัสนำหน้าของหมวดหมู่ก่อนเพิ่มหนังสือ");
  }

  const normalizedCode = normalizeCopyCode(mainBookCode);
  const sequenceText = normalizedCode.startsWith(normalizedPrefix)
    ? normalizedCode.slice(normalizedPrefix.length)
    : "";
  if (!/^\d+$/.test(sequenceText)) {
    throw new Error(
      `รหัสหนังสือหลักต้องขึ้นต้นด้วย ${normalizedPrefix} และตามด้วยเลขอย่างน้อย 3 หลัก เช่น ${normalizedPrefix}001`
    );
  }

  const sequence = Number.parseInt(sequenceText, 10);
  const canonicalCode = `${normalizedPrefix}${String(sequence).padStart(3, "0")}`;
  if (!Number.isSafeInteger(sequence) || sequence < 1 || normalizedCode !== canonicalCode) {
    throw new Error(
      `รหัสหนังสือหลักต้องขึ้นต้นด้วย ${normalizedPrefix} และตามด้วยเลขอย่างน้อย 3 หลัก เช่น ${normalizedPrefix}001`
    );
  }

  return sequence;
}

export function buildCopyCode(sequence, year = new Date().getFullYear()) {
  const safeSeq = Math.max(1, Number.parseInt(sequence, 10) || 1);
  return `LIB-${year}-${String(safeSeq).padStart(5, "0")}`;
}

export function buildBookCopyCode(prefix, bookSequence, copySequence) {
  const normalizedPrefix = normalizeCopyCodePrefix(prefix);
  const safeBookSequence = Number.parseInt(bookSequence, 10);
  const safeCopySequence = Number.parseInt(copySequence, 10);

  if (!normalizedPrefix) {
    throw new Error("รหัสหมวดต้องเป็นตัวอักษรภาษาอังกฤษ 1-4 ตัว");
  }
  if (!Number.isInteger(safeBookSequence) || safeBookSequence < 1) {
    throw new Error("ลำดับหนังสือไม่ถูกต้อง");
  }
  if (!Number.isInteger(safeCopySequence) || safeCopySequence < 1) {
    throw new Error("ลำดับสำเนาหนังสือไม่ถูกต้อง");
  }

  return `${normalizedPrefix}${String(safeBookSequence).padStart(3, "0")}-${String(
    safeCopySequence
  ).padStart(3, "0")}`;
}

export function buildBookCopyBatch({
  prefix,
  bookSequence,
  startSequence = 0,
  count = 0,
}) {
  const total = Number.parseInt(count, 10) || 0;
  const base = Math.max(0, Number.parseInt(startSequence, 10) || 0);
  if (total <= 0) return [];

  return Array.from({ length: total }, (_, index) =>
    buildBookCopyCode(prefix, bookSequence, base + index + 1)
  );
}

export function parseCopySequence(copyCode, year) {
  const normalized = normalizeCopyCode(copyCode);
  const match = normalized.match(/^LIB-(\d{4})-(\d+)$/);
  if (!match) return 0;
  if (year !== undefined && Number(match[1]) !== Number(year)) return 0;
  return Number.parseInt(match[2], 10) || 0;
}

export function buildCopyBatch({ startSequence = 0, count = 0, year = new Date().getFullYear() }) {
  const total = Number.parseInt(count, 10) || 0;
  if (total <= 0) return [];
  const base = Math.max(0, Number.parseInt(startSequence, 10) || 0);
  const codes = [];
  for (let i = 1; i <= total; i += 1) {
    codes.push(buildCopyCode(base + i, year));
  }
  return codes;
}

export function calculateRemainingCopies({ availableCount, reservationCount = 0 }) {
  const available = Math.max(0, Number(availableCount) || 0);
  const reserved = Math.max(0, Number(reservationCount) || 0);
  return Math.max(0, available - reserved);
}
