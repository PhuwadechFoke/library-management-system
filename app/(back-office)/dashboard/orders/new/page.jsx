"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import toast from "react-hot-toast";
import { BookOpen, Eye, Plus, Sparkles, Store, Trash2 } from "lucide-react";
import FormHeader from "@/components/backoffice/FormHeader";
import BookDetailPreviewModal from "@/components/backoffice/BookDetailPreviewModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { getData } from "@/lib/getData";

function createEmptyItem() {
  return {
    mode: "existing", // "existing" | "new"
    bookId: "",
    bookQuery: "",
    showSuggestions: false,
    newBookTitle: "",
    newBookAuthor: "",
    newBookIsbn: "",
    newBookCallNumber: "",
    newBookCategoryId: "",
    newBookDescription: "",
    unitPrice: "",
    quantity: 1,
  };
}

export default function NewOrderPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [supplierName, setSupplierName] = useState("");
  const [supplierContact, setSupplierContact] = useState("");
  const [showSupplierSuggestions, setShowSupplierSuggestions] = useState(false);
  const [items, setItems] = useState([createEmptyItem()]);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [previewBook, setPreviewBook] = useState(null);

  const { data: books, isLoading: booksLoading } = useQuery({
    queryKey: ["order-books"],
    queryFn: () => getData("admin/books"),
  });

  const { data: categories } = useQuery({
    queryKey: ["order-categories"],
    queryFn: () => getData("admin/categories"),
  });

  const { data: frequentSuppliers } = useQuery({
    queryKey: ["order-frequent-suppliers"],
    queryFn: () => getData("admin/orders/suppliers"),
  });

  const booksById = useMemo(() => {
    const map = new Map();
    (books || []).forEach((b) => map.set(b.id, b));
    return map;
  }, [books]);

  const categoriesById = useMemo(() => {
    const map = new Map();
    (categories || []).forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const matchingSuppliers = useMemo(() => {
    const list = Array.isArray(frequentSuppliers) ? frequentSuppliers : [];
    const q = supplierName.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (supplier) =>
        supplier.supplierName.toLowerCase().includes(q) ||
        (supplier.supplierContact || "").toLowerCase().includes(q)
    );
  }, [frequentSuppliers, supplierName]);

  const selectSupplier = (supplier) => {
    setSupplierName(supplier.supplierName);
    if (supplier.supplierContact) {
      setSupplierContact(supplier.supplierContact);
    }
    setShowSupplierSuggestions(false);
  };

  const totalAmount = useMemo(() => {
    return items.reduce((sum, item) => {
      const qty = Number(item.quantity) || 0;
      const existingBook = item.mode === "existing" ? booksById.get(item.bookId) : null;
      const price =
        item.unitPrice !== "" && item.unitPrice !== undefined
          ? Number(item.unitPrice) || 0
          : existingBook?.price || 0;
      return sum + price * qty;
    }, 0);
  }, [items, booksById]);

  const totalBooksCount = useMemo(() => {
    return items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  }, [items]);

  const updateItem = (index, patch) => {
    setItems((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row))
    );
  };

  const selectExistingBook = (index, book) => {
    updateItem(index, {
      mode: "existing",
      bookId: book.id,
      bookQuery: book.title,
      showSuggestions: false,
      unitPrice: book.price ?? 0,
    });
  };

  const switchToNewBook = (index, typedTitle = "") => {
    const row = items[index];
    updateItem(index, {
      mode: "new",
      bookId: "",
      showSuggestions: false,
      newBookTitle: (typedTitle || row.bookQuery || row.newBookTitle || "").trim(),
      unitPrice: row.unitPrice === "" ? "" : row.unitPrice,
    });
  };

  const switchToExistingBook = (index) => {
    updateItem(index, {
      mode: "existing",
      bookId: "",
      bookQuery: "",
      newBookTitle: "",
      unitPrice: "",
    });
  };

  const addItemRow = () => {
    setItems((prev) => [...prev, createEmptyItem()]);
  };

  const removeItemRow = (index) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!session?.user?.id) return toast.error("ไม่พบข้อมูลผู้ดูแล");
    if (!supplierName.trim()) return toast.error("กรุณาระบุชื่อร้าน / ผู้จัดจำหน่าย");

    const payloadItems = [];
    for (let i = 0; i < items.length; i += 1) {
      const row = items[i];
      const quantity = Number(row.quantity) || 0;
      if (quantity < 1) {
        return toast.error(`รายการที่ ${i + 1}: กรุณาระบุจำนวนอย่างน้อย 1 เล่ม`);
      }

      if (row.mode === "existing") {
        if (!row.bookId) {
          return toast.error(
            `รายการที่ ${i + 1}: กรุณาเลือกหนังสือจากคลัง หรือเลือกสั่งซื้อเป็นหนังสือใหม่`
          );
        }
        payloadItems.push({
          bookId: row.bookId,
          unitPrice:
            row.unitPrice !== "" && row.unitPrice !== undefined
              ? Number(row.unitPrice)
              : undefined,
          quantity,
        });
      } else {
        const title = row.newBookTitle.trim();
        if (!title) {
          return toast.error(`รายการที่ ${i + 1}: กรุณากรอกชื่อหนังสือใหม่`);
        }
        const unitPrice = Number(row.unitPrice);
        if (row.unitPrice === "" || !Number.isFinite(unitPrice) || unitPrice < 0) {
          return toast.error(`รายการที่ ${i + 1}: กรุณาระบุราคาต่อเล่มของ "${title}"`);
        }
        payloadItems.push({
          newBookTitle: title,
          newBookAuthor: row.newBookAuthor.trim() || null,
          newBookIsbn: row.newBookIsbn.trim() || null,
          newBookCallNumber: row.newBookCallNumber.trim() || null,
          newBookCategoryId: row.newBookCategoryId || null,
          newBookDescription: row.newBookDescription.trim() || null,
          unitPrice,
          quantity,
        });
      }
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderById: session.user.id,
          supplierName: supplierName.trim(),
          supplierContact: supplierContact.trim(),
          note,
          items: payloadItems,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message);
      toast.success("เพิ่มคำสั่งซื้อเรียบร้อย");
      router.push("/dashboard/orders");
    } catch (error) {
      toast.error(error.message || "ไม่สามารถเพิ่มคำสั่งซื้อได้");
    } finally {
      setSubmitting(false);
    }
  };

  if (booksLoading) {
    return (
      <>
        <FormHeader title="เพิ่มคำสั่งซื้อ" loading />
        <Skeleton className="h-96 w-full" />
      </>
    );
  }

  return (
    <div>
      <FormHeader title="เพิ่มคำสั่งซื้อ" />
      <form
        onSubmit={submit}
        className="w-full space-y-5 rounded-sm border p-4 sm:p-6 md:p-8"
      >
        {/* ร้านหนังสือ / ผู้จัดจำหน่าย */}
        <div className="space-y-3 rounded-md border p-4 bg-muted/20">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Store className="w-4 h-4 text-primary" />
            <span>ข้อมูลร้านหนังสือ / ผู้จัดจำหน่าย</span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="relative">
              <label className="block text-sm font-medium">
                ชื่อร้าน / ผู้จัดจำหน่าย
                <Input
                  className="mt-1"
                  value={supplierName}
                  onFocus={() => setShowSupplierSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSupplierSuggestions(false), 180)}
                  onChange={(event) => {
                    setSupplierName(event.target.value);
                    setShowSupplierSuggestions(true);
                  }}
                  placeholder="พิมพ์ชื่อร้านหนังสือ หรือคลิกเพื่อเลือกร้านที่สั่งซื้อบ่อย"
                  required
                />
              </label>

              {showSupplierSuggestions && matchingSuppliers.length > 0 && (
                <div className="absolute z-20 mt-1 w-full max-h-48 overflow-y-auto rounded-md border bg-popover shadow-md text-sm">
                  {matchingSuppliers.map((supplier) => (
                    <button
                      key={supplier.supplierName}
                      type="button"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        selectSupplier(supplier);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-accent flex items-center justify-between gap-2 border-b last:border-b-0"
                    >
                      <div>
                        <p className="font-medium">{supplier.supplierName}</p>
                        {supplier.supplierContact && (
                          <p className="text-xs text-muted-foreground">
                            {supplier.supplierContact}
                          </p>
                        )}
                      </div>
                      <Badge variant="secondary" className="text-[11px] shrink-0">
                        สั่งแล้ว {supplier.orderCount} ครั้ง
                      </Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <label className="block text-sm font-medium">
              ข้อมูลติดต่อผู้จัดจำหน่าย
              <Input
                className="mt-1"
                value={supplierContact}
                onChange={(event) => setSupplierContact(event.target.value)}
                placeholder="โทรศัพท์, อีเมล หรือผู้ติดต่อ"
              />
            </label>
          </div>
        </div>

        {/* รายการหนังสือ (เพิ่มได้หลายรายการ ทั้งที่มีในคลังและหนังสือใหม่) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold">
              รายการหนังสือที่สั่งซื้อ ({items.length} รายการ)
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addItemRow}
              className="gap-1.5"
            >
              <Plus className="w-4 h-4" />
              เพิ่มรายการหนังสือ
            </Button>
          </div>

          {items.map((row, index) => {
            const selectedBook = row.mode === "existing" ? booksById.get(row.bookId) : null;
            const queryText = row.bookQuery.trim().toLowerCase();
            const filteredBooks = (books || []).filter((b) => {
              if (!queryText) return true;
              return (
                (b.title || "").toLowerCase().includes(queryText) ||
                (b.author || "").toLowerCase().includes(queryText) ||
                (b.isbn || "").toLowerCase().includes(queryText) ||
                (b.callNumber || "").toLowerCase().includes(queryText)
              );
            });
            const rowUnitPrice =
              row.unitPrice !== "" && row.unitPrice !== undefined
                ? Number(row.unitPrice) || 0
                : selectedBook?.price || 0;
            const rowTotal = rowUnitPrice * (Number(row.quantity) || 0);

            return (
              <div
                key={index}
                className="rounded-md border p-4 space-y-3 bg-muted/20"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">รายการที่ {index + 1}</span>
                    {row.mode === "new" ? (
                      <Badge className="bg-blue-600/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 gap-1">
                        <Sparkles className="w-3 h-3" />
                        หนังสือใหม่ (ยังไม่มีในห้องสมุด)
                      </Badge>
                    ) : (
                      <Badge variant="outline">เลือกจากหนังสือในคลัง</Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {row.mode === "existing" ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => switchToNewBook(index)}
                        className="text-xs text-blue-600 dark:text-blue-400"
                      >
                        + พิมพ์เป็นหนังสือใหม่
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => switchToExistingBook(index)}
                        className="text-xs"
                      >
                        เปลี่ยนเป็นเลือกจากคลัง
                      </Button>
                    )}

                    {selectedBook && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setPreviewBook(selectedBook)}
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        รายละเอียด
                      </Button>
                    )}

                    {row.mode === "new" && row.newBookTitle.trim() && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setPreviewBook({
                            title: row.newBookTitle,
                            author: row.newBookAuthor || "ไม่ระบุ",
                            isbn: row.newBookIsbn,
                            callNumber: row.newBookCallNumber,
                            description: row.newBookDescription,
                            price: Number(row.unitPrice) || 0,
                            category: categoriesById.get(row.newBookCategoryId) || null,
                            isNewBook: true,
                          })
                        }
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        ดูตัวอย่าง
                      </Button>
                    )}

                    {items.length > 1 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => removeItemRow(index)}
                        title="ลบรายการนี้"
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    )}
                  </div>
                </div>

                {row.mode === "existing" ? (
                  <div className="grid sm:grid-cols-12 gap-3 items-end">
                    <div className="relative sm:col-span-6">
                      <label className="block text-sm font-medium">
                        ค้นหา / พิมพ์ชื่อหนังสือ (หรือเลือกสั่งเป็นเล่มใหม่)
                        <Input
                          className="mt-1"
                          value={row.bookQuery}
                          onFocus={() => updateItem(index, { showSuggestions: true })}
                          onBlur={() =>
                            setTimeout(
                              () => updateItem(index, { showSuggestions: false }),
                              180
                            )
                          }
                          onChange={(event) => {
                            const val = event.target.value;
                            updateItem(index, {
                              bookQuery: val,
                              bookId:
                                selectedBook && selectedBook.title === val
                                  ? row.bookId
                                  : "",
                              showSuggestions: true,
                            });
                          }}
                          placeholder="พิมพ์ชื่อหนังสือ, ผู้แต่ง, ISBN..."
                        />
                      </label>

                      {row.showSuggestions && (
                        <div className="absolute z-20 mt-1 w-full max-h-64 overflow-y-auto rounded-md border bg-popover shadow-md text-sm">
                          {row.bookQuery.trim() && (
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                switchToNewBook(index, row.bookQuery);
                              }}
                              className="w-full px-3 py-2 text-left bg-blue-500/10 hover:bg-blue-500/20 text-blue-700 dark:text-blue-300 border-b flex items-center gap-2 font-medium"
                            >
                              <Sparkles className="w-4 h-4 shrink-0" />
                              <span>
                                สั่งซื้อเป็นหนังสือใหม่: &quot;{row.bookQuery.trim()}&quot;
                              </span>
                            </button>
                          )}
                          {filteredBooks.length === 0 ? (
                            <div className="px-3 py-3 text-xs text-muted-foreground">
                              ไม่พบหนังสือชื่อนี้ในคลัง — กดปุ่มด้านบนเพื่อสั่งซื้อเป็นหนังสือใหม่ได้เลย
                            </div>
                          ) : (
                            filteredBooks.slice(0, 30).map((book) => (
                              <button
                                key={book.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  selectExistingBook(index, book);
                                }}
                                className="w-full px-3 py-2 text-left hover:bg-accent border-b last:border-b-0 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="font-medium truncate">{book.title}</p>
                                  <p className="text-xs text-muted-foreground truncate">
                                    {book.author || "-"}
                                    {book.isbn ? ` · ISBN: ${book.isbn}` : ""}
                                  </p>
                                </div>
                                <div className="text-right shrink-0 text-xs">
                                  <p className="font-semibold">
                                    {(book.price || 0).toLocaleString()} บ.
                                  </p>
                                  <p className="text-muted-foreground">
                                    ว่าง {book.remaining ?? 0}
                                  </p>
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    <label className="block text-sm font-medium sm:col-span-3">
                      ราคา/เล่ม (บาท)
                      <Input
                        className="mt-1"
                        type="number"
                        min="0"
                        value={row.unitPrice}
                        onChange={(event) =>
                          updateItem(index, { unitPrice: event.target.value })
                        }
                        placeholder="ราคา"
                      />
                    </label>

                    <label className="block text-sm font-medium sm:col-span-3">
                      จำนวน (เล่ม)
                      <Input
                        className="mt-1"
                        type="number"
                        min="1"
                        value={row.quantity}
                        onChange={(event) =>
                          updateItem(index, { quantity: event.target.value })
                        }
                        required
                      />
                    </label>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid sm:grid-cols-12 gap-3">
                      <label className="block text-sm font-medium sm:col-span-6">
                        ชื่อหนังสือใหม่ *
                        <Input
                          className="mt-1"
                          value={row.newBookTitle}
                          onChange={(event) =>
                            updateItem(index, { newBookTitle: event.target.value })
                          }
                          placeholder="กรอกชื่อหนังสือใหม่ที่ต้องการสั่งซื้อ"
                          required
                        />
                      </label>
                      <label className="block text-sm font-medium sm:col-span-3">
                        ราคา/เล่ม (บาท) *
                        <Input
                          className="mt-1"
                          type="number"
                          min="0"
                          value={row.unitPrice}
                          onChange={(event) =>
                            updateItem(index, { unitPrice: event.target.value })
                          }
                          placeholder="เช่น 250"
                          required
                        />
                      </label>
                      <label className="block text-sm font-medium sm:col-span-3">
                        จำนวน (เล่ม) *
                        <Input
                          className="mt-1"
                          type="number"
                          min="1"
                          value={row.quantity}
                          onChange={(event) =>
                            updateItem(index, { quantity: event.target.value })
                          }
                          required
                        />
                      </label>
                    </div>

                    <div className="grid sm:grid-cols-4 gap-3">
                      <label className="block text-xs font-medium">
                        ชื่อผู้แต่ง
                        <Input
                          className="mt-1 h-9 text-sm"
                          value={row.newBookAuthor}
                          onChange={(event) =>
                            updateItem(index, { newBookAuthor: event.target.value })
                          }
                          placeholder="ไม่บังคับ"
                        />
                      </label>
                      <label className="block text-xs font-medium">
                        หมวดหมู่หนังสือ
                        <select
                          className="mt-1 flex h-9 w-full rounded-md border bg-background px-2 text-sm"
                          value={row.newBookCategoryId}
                          onChange={(event) =>
                            updateItem(index, { newBookCategoryId: event.target.value })
                          }
                        >
                          <option value="">เลือกหมวดหมู่ (ค่าเริ่มต้นอัตโนมัติ)</option>
                          {(categories || []).map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-medium">
                        เลข ISBN
                        <Input
                          className="mt-1 h-9 text-sm font-mono"
                          value={row.newBookIsbn}
                          onChange={(event) =>
                            updateItem(index, { newBookIsbn: event.target.value })
                          }
                          placeholder="ไม่บังคับ"
                        />
                      </label>
                      <label className="block text-xs font-medium">
                        เลขหมู่ (Call Number)
                        <Input
                          className="mt-1 h-9 text-sm font-mono"
                          value={row.newBookCallNumber}
                          onChange={(event) =>
                            updateItem(index, { newBookCallNumber: event.target.value })
                          }
                          placeholder="เช่น 005.133"
                        />
                      </label>
                    </div>

                    <label className="block text-xs font-medium">
                      รายละเอียดเพิ่มเติมของหนังสือ
                      <Input
                        className="mt-1 h-9 text-sm"
                        value={row.newBookDescription}
                        onChange={(event) =>
                          updateItem(index, { newBookDescription: event.target.value })
                        }
                        placeholder="คำอธิบาย / สำนักพิมพ์ / ฉบับพิมพ์ (ไม่บังคับ)"
                      />
                    </label>
                  </div>
                )}

                {selectedBook && (
                  <div className="flex flex-col sm:flex-row gap-3 rounded-md border bg-card p-3 text-xs sm:text-sm">
                    {selectedBook.imageUrl ? (
                      <Image
                        src={selectedBook.imageUrl}
                        alt={selectedBook.title}
                        width={64}
                        height={88}
                        className="w-16 h-22 object-cover rounded border shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-22 rounded border bg-muted flex items-center justify-center shrink-0">
                        <BookOpen className="w-5 h-5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex-1 grid sm:grid-cols-3 gap-x-4 gap-y-1">
                      <div>
                        <span className="text-muted-foreground">ชื่อเรื่อง: </span>
                        <span className="font-semibold">{selectedBook.title}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">ผู้แต่ง: </span>
                        <span>{selectedBook.author || "-"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">หมวดหมู่: </span>
                        <span>
                          {selectedBook.categoryTitle || selectedBook.category?.title || "-"}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">ISBN: </span>
                        <span className="font-mono">{selectedBook.isbn || "-"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">เลขหมู่: </span>
                        <span className="font-mono">{selectedBook.callNumber || "-"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">สต็อกปัจจุบัน: </span>
                        <span>
                          ว่าง {selectedBook.remaining ?? 0} / ทั้งหมด{" "}
                          {selectedBook.quantity ?? 0} เล่ม
                        </span>
                      </div>
                      {selectedBook.description && (
                        <div className="sm:col-span-3 text-xs text-muted-foreground line-clamp-2 pt-1">
                          {selectedBook.description}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex justify-end text-xs text-muted-foreground">
                  ยอดรวมรายการนี้:{" "}
                  <span className="ml-1 font-semibold text-foreground">
                    {rowTotal.toLocaleString()} บาท
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <label className="block text-sm font-medium">
          หมายเหตุใบสั่งซื้อ
          <Textarea
            className="mt-1"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t text-sm">
          <div>
            รวมทั้งหมด{" "}
            <span className="font-semibold">
              {items.length} รายการ ({totalBooksCount.toLocaleString()} เล่ม)
            </span>{" "}
            — ยอดรวมสุทธิ{" "}
            <span className="font-bold text-blue-600 dark:text-blue-400">
              {totalAmount.toLocaleString()} บาท
            </span>
          </div>
          <Button type="submit" disabled={submitting}>
            {submitting ? "กำลังบันทึก..." : "บันทึกคำสั่งซื้อ"}
          </Button>
        </div>
      </form>

      <BookDetailPreviewModal
        isOpen={!!previewBook}
        onClose={() => setPreviewBook(null)}
        book={previewBook}
      />
    </div>
  );
}
