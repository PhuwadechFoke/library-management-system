import test from "node:test";
import assert from "node:assert/strict";
import {
  aggregateFrequentSuppliers,
  resolveOrderItemBookDisplay,
} from "../lib/orderHelpers.mjs";

test("aggregateFrequentSuppliers groups by store name, skips cancelled, and sorts by frequency", () => {
  const suppliers = aggregateFrequentSuppliers([
    { supplierName: "ซีเอ็ดบุ๊ค", supplierContact: "02-111-1111", status: "COMPLETED", createdAt: "2026-10-01T10:00:00Z" },
    { supplierName: "ร้านนายอินทร์", supplierContact: "02-222-2222", status: "CONFIRMED", createdAt: "2026-11-01T10:00:00Z" },
    { supplierName: "ซีเอ็ดบุ๊ค", supplierContact: "02-999-9999", status: "CONFIRMED", createdAt: "2026-11-10T10:00:00Z" },
    { supplierName: "ร้านยกเลิก", supplierContact: "000", status: "CANCELLED", createdAt: "2026-11-12T10:00:00Z" },
  ]);

  assert.equal(suppliers.length, 2);
  assert.equal(suppliers[0].supplierName, "ซีเอ็ดบุ๊ค");
  assert.equal(suppliers[0].orderCount, 2);
  assert.equal(suppliers[0].supplierContact, "02-999-9999");
  assert.equal(suppliers[1].supplierName, "ร้านนายอินทร์");
  assert.equal(suppliers[1].orderCount, 1);
});

test("resolveOrderItemBookDisplay returns existing book or new-book metadata", () => {
  const existing = resolveOrderItemBookDisplay({
    book: { id: "b1", title: "คณิตศาสตร์", author: "สมชาย", price: 150 },
    unitPrice: 150,
  });
  assert.equal(existing.isNewBook, false);
  assert.equal(existing.title, "คณิตศาสตร์");

  const brandNew = resolveOrderItemBookDisplay({
    book: null,
    newBookTitle: "AI ฉบับปฏิบัติ",
    newBookAuthor: "ดร. เอ",
    newBookIsbn: "9786160000001",
    newBookCallNumber: "006.3",
    newBookCategory: { id: "c1", title: "คอมพิวเตอร์" },
    unitPrice: 320,
  });
  assert.equal(brandNew.isNewBook, true);
  assert.equal(brandNew.title, "AI ฉบับปฏิบัติ");
  assert.equal(brandNew.price, 320);
  assert.equal(brandNew.category.title, "คอมพิวเตอร์");
});
