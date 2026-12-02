/**
 * Aggregate frequent bookstores/suppliers from historical BookOrder records.
 */
export function aggregateFrequentSuppliers(orders = [], limit = 10) {
  const byName = new Map();

  for (const order of orders) {
    if (!order || order.status === "CANCELLED") continue;
    const rawName = String(order.supplierName || "").trim();
    if (!rawName) continue;

    const key = rawName.toLowerCase();
    const contact = String(order.supplierContact || "").trim();
    const createdAt = order.createdAt ? new Date(order.createdAt).getTime() : 0;

    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, {
        supplierName: rawName,
        supplierContact: contact,
        orderCount: 1,
        lastOrderedAt: order.createdAt || null,
        _lastTs: createdAt,
      });
    } else {
      existing.orderCount += 1;
      if (createdAt >= existing._lastTs) {
        existing._lastTs = createdAt;
        existing.supplierName = rawName;
        existing.lastOrderedAt = order.createdAt || existing.lastOrderedAt;
        if (contact) {
          existing.supplierContact = contact;
        }
      } else if (!existing.supplierContact && contact) {
        existing.supplierContact = contact;
      }
    }
  }

  return Array.from(byName.values())
    .sort((a, b) => {
      if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
      return b._lastTs - a._lastTs;
    })
    .slice(0, limit)
    .map(({ _lastTs, ...rest }) => rest);
}

/**
 * Normalize a BookOrderItem into displayable book info whether it references
 * an existing Book or a brand-new book not yet in the library catalog.
 */
export function resolveOrderItemBookDisplay(item) {
  if (!item) return null;
  if (item.book) {
    return {
      ...item.book,
      isNewBook: false,
    };
  }
  return {
    id: null,
    title: item.newBookTitle || "หนังสือใหม่ (ยังไม่ได้ระบุชื่อ)",
    author: item.newBookAuthor || "ไม่ระบุ",
    isbn: item.newBookIsbn || null,
    callNumber: item.newBookCallNumber || null,
    description: item.newBookDescription || null,
    price: item.unitPrice ?? 0,
    quantity: 0,
    remaining: 0,
    imageUrl: null,
    category: item.newBookCategory || null,
    isNewBook: true,
  };
}
