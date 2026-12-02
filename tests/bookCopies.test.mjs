import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBookCopyBatch,
  buildBookCopyCode,
  buildCopyBatch,
  buildCopyCode,
  calculateRemainingCopies,
  normalizeCopyCode,
  normalizeCopyCodePrefix,
  parseMainBookCodeSequence,
  parseCopySequence,
} from "../lib/bookCopyFormat.mjs";

test("buildBookCopyCode separates a title series from its physical copy sequence", () => {
  assert.equal(buildBookCopyCode("b", 1, 1), "B001-001");
  assert.equal(buildBookCopyCode("B", 1, 2), "B001-002");
  assert.equal(buildBookCopyCode("A", 12, 1000), "A012-1000");
});

test("buildBookCopyBatch continues the copy sequence for one title", () => {
  assert.deepEqual(
    buildBookCopyBatch({
      prefix: "B",
      bookSequence: 1,
      startSequence: 1,
      count: 2,
    }),
    ["B001-002", "B001-003"]
  );
});

test("copy code prefixes are normalized and must be short English letters", () => {
  assert.equal(normalizeCopyCodePrefix(" b "), "B");
  assert.equal(normalizeCopyCodePrefix("หมวด"), "");
  assert.throws(() => buildBookCopyCode("B-1", 1, 1));
});

test("manual main book codes must match the category prefix and canonical sequence", () => {
  assert.equal(parseMainBookCodeSequence(" b001 ", "B"), 1);
  assert.equal(parseMainBookCodeSequence("B1200", "B"), 1200);
  assert.throws(() => parseMainBookCodeSequence("A001", "B"), /ขึ้นต้นด้วย B/);
  assert.throws(() => parseMainBookCodeSequence("B01", "B"), /อย่างน้อย 3 หลัก/);
  assert.throws(() => parseMainBookCodeSequence("B000", "B"), /อย่างน้อย 3 หลัก/);
  assert.throws(() => parseMainBookCodeSequence("B001", null), /กำหนดรหัสนำหน้า/);
});

test("buildCopyCode formats padded library codes", () => {
  assert.equal(buildCopyCode(1, 2026), "LIB-2026-00001");
  assert.equal(buildCopyCode(50, 2026), "LIB-2026-00050");
  assert.equal(buildCopyCode(100000, 2026), "LIB-2026-100000");
});

test("buildCopyBatch generates 50 unique sequential codes when receiving 50 books", () => {
  const batch = buildCopyBatch({ startSequence: 0, count: 50, year: 2026 });
  assert.equal(batch.length, 50);
  assert.equal(batch[0], "LIB-2026-00001");
  assert.equal(batch[49], "LIB-2026-00050");
  assert.equal(new Set(batch).size, 50);
});

test("buildCopyBatch continues cleanly from the previous max sequence", () => {
  const nextBatch = buildCopyBatch({ startSequence: 50, count: 10, year: 2026 });
  assert.equal(nextBatch[0], "LIB-2026-00051");
  assert.equal(nextBatch[9], "LIB-2026-00060");
});

test("parseCopySequence extracts sequence for matching year only", () => {
  assert.equal(parseCopySequence("lib-2026-00042", 2026), 42);
  assert.equal(parseCopySequence("LIB-2025-00042", 2026), 0);
  assert.equal(parseCopySequence("INVALID", 2026), 0);
});

test("normalizeCopyCode trims and uppercases user scan input", () => {
  assert.equal(normalizeCopyCode("  lib-2026-00007 \n"), "LIB-2026-00007");
});

test("calculateRemainingCopies subtracts reservations without going negative", () => {
  assert.equal(calculateRemainingCopies({ availableCount: 5, reservationCount: 1 }), 4);
  assert.equal(calculateRemainingCopies({ availableCount: 1, reservationCount: 3 }), 0);
});
