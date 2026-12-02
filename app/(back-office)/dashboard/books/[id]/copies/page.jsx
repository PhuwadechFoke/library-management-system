"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowLeft, BookOpen, QrCode, Search } from "lucide-react";
import { getData } from "@/lib/getData";
import { BOOK_COPY_STATUS_META } from "@/lib/bookCopyFormat.mjs";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import BookCopyLabelsModal from "@/components/backoffice/BookCopyLabelsModal";

const STATUS_FILTERS = [
  { value: "ALL", label: "ทั้งหมด" },
  { value: "AVAILABLE", label: "พร้อมให้ยืม" },
  { value: "BORROWED", label: "กำลังถูกยืม" },
  { value: "DAMAGED", label: "ชำรุด" },
  { value: "LOST", label: "สูญหาย" },
];

const PAGE_SIZE = 20;

export default function BookCopiesPage({ params: { id } }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [searchCode, setSearchCode] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [showLabelsModal, setShowLabelsModal] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const {
    data: book,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["book", id],
    queryFn: () => getData(`admin/books/${id}`),
  });

  const copies = useMemo(() => book?.copies || [], [book]);

  const filteredCopies = useMemo(() => {
    const q = searchCode.trim().toLowerCase();
    return copies.filter((copy) => {
      const matchesStatus =
        statusFilter === "ALL" || copy.status === statusFilter;
      const matchesQuery =
        !q || copy.copyCode.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [copies, searchCode, statusFilter]);

  const totalPages = Math.ceil(filteredCopies.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const pageStartIndex = (currentPage - 1) * PAGE_SIZE;
  const visibleCopies = filteredCopies.slice(
    pageStartIndex,
    pageStartIndex + PAGE_SIZE
  );
  const pageNumbers = useMemo(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const pages = [1];
    if (currentPage > 3) pages.push("...");
    for (
      let pageNumber = Math.max(2, currentPage - 1);
      pageNumber <= Math.min(totalPages - 1, currentPage + 1);
      pageNumber += 1
    ) {
      pages.push(pageNumber);
    }
    if (currentPage < totalPages - 2) pages.push("...");
    pages.push(totalPages);
    return pages;
  }, [currentPage, totalPages]);

  const handleStatusChange = async (copyId, nextStatus) => {
    setUpdatingId(copyId);
    try {
      const res = await fetch(`/api/admin/book-copies/${copyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.message || "อัปเดตสถานะไม่สำเร็จ");
      toast.success("อัปเดตสถานะเล่มหนังสือเรียบร้อย");
      await queryClient.invalidateQueries({ queryKey: ["book", id] });
      await queryClient.invalidateQueries({ queryKey: ["books"] });
    } catch (err) {
      toast.error(err.message || "เกิดข้อผิดพลาดในการอัปเดตสถานะ");
    } finally {
      setUpdatingId(null);
    }
  };

  if (error) return <div className="p-6">Error: {error.message}</div>;
  if (isLoading || !book) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 py-4 px-6 border rounded-sm">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="w-4 h-4 mr-1" />
            ย้อนกลับ
          </Button>
          <div>
            <h2 className="text-xl font-semibold">จัดการรหัสหนังสือรายเล่ม</h2>
            <p className="text-sm text-muted-foreground">{book.title}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => setShowLabelsModal(true)}
            disabled={filteredCopies.length === 0}
            className="gap-2"
          >
            <QrCode className="w-4 h-4" />
            พิมพ์ QR รหัสเล่ม ({filteredCopies.length})
          </Button>
          <Link href={`/dashboard/books/borrow/${book.id}`}>
            <Button disabled={(book.remaining ?? 0) <= 0}>ยืมหนังสือเรื่องนี้</Button>
          </Link>
        </div>
      </div>

      {/* Book Info Summary */}
      <div className="flex flex-col sm:flex-row gap-4 p-4 sm:p-6 border rounded-sm">
        {book.imageUrl ? (
          <Image
            src={book.imageUrl}
            alt={book.title}
            width={110}
            height={150}
            className="w-24 h-32 object-cover rounded-sm border shrink-0"
          />
        ) : (
          <div className="w-24 h-32 rounded-sm border bg-muted flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6 text-muted-foreground" />
          </div>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 text-sm">
          <div>
            <span className="text-muted-foreground block text-xs">ชื่อหนังสือ</span>
            <span className="font-semibold">{book.title}</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-xs">ผู้แต่ง</span>
            <span>{book.author || "-"}</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-xs">ISBN</span>
            <span className="font-mono">{book.isbn || "-"}</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-xs">เลขหมู่ (Call No.)</span>
            <span className="font-mono">{book.callNumber || "-"}</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-xs">หมวดหมู่</span>
            <span>{book.category?.title || "-"}</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-xs">ทั้งหมดในระบบ</span>
            <span className="font-semibold">{copies.length} เล่ม</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-xs">พร้อมให้ยืม (หักจองแล้ว)</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {book.remaining ?? 0} เล่ม
            </span>
          </div>
          <div>
            <span className="text-muted-foreground block text-xs">กำลังถูกยืม</span>
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              {copies.filter((c) => c.status === "BORROWED").length} เล่ม
            </span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => {
            const count =
              f.value === "ALL"
                ? copies.length
                : copies.filter((c) => c.status === f.value).length;
            return (
              <Button
                key={f.value}
                size="sm"
                variant={statusFilter === f.value ? "default" : "outline"}
                onClick={() => {
                  setPage(1);
                  setStatusFilter(f.value);
                }}
              >
                {f.label} ({count})
              </Button>
            );
          })}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchCode}
            onChange={(e) => {
              setPage(1);
              setSearchCode(e.target.value);
            }}
            placeholder="ค้นหารหัสเล่ม เช่น B001-001"
            className="pl-9"
          />
        </div>
      </div>

      {/* Copies Table */}
      <div className="overflow-x-auto border rounded-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left">
              <th className="p-3">#</th>
              <th className="p-3">รหัสเล่ม (Copy Code)</th>
              <th className="p-3">สถานะ</th>
              <th className="p-3">แหล่งที่มา (ใบสั่งซื้อ)</th>
              <th className="p-3">ผู้ยืมปัจจุบัน</th>
              <th className="p-3">หมายเหตุ</th>
              <th className="p-3 text-right">ปรับสถานะ</th>
            </tr>
          </thead>
          <tbody>
            {filteredCopies.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted-foreground">
                  ไม่พบรหัสหนังสือที่ตรงกับเงื่อนไข
                </td>
              </tr>
            ) : (
              visibleCopies.map((copy, index) => {
                const statusMeta = BOOK_COPY_STATUS_META[copy.status] || {
                  label: copy.status,
                  className: "",
                };
                const activeBorrow = copy.borrows?.[0];
                const borrowerName = activeBorrow?.borrower
                  ? `${activeBorrow.borrower.prefix || ""} ${activeBorrow.borrower.fullName || ""}`.trim()
                  : null;
                return (
                  <tr key={copy.id} className="border-b hover:bg-muted/20">
                    <td className="p-3 text-muted-foreground">
                      {pageStartIndex + index + 1}
                    </td>
                    <td className="p-3 font-mono font-semibold">{copy.copyCode}</td>
                    <td className="p-3">
                      <Badge variant="outline" className={statusMeta.className}>
                        {statusMeta.label}
                      </Badge>
                    </td>
                    <td className="p-3">
                      {copy.receipt?.order ? (
                        <Link
                          href={`/dashboard/orders/${copy.receipt.order.id}`}
                          className="text-blue-600 dark:text-blue-400 hover:underline font-mono text-xs"
                        >
                          {copy.receipt.order.orderNumber}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground text-xs">เพิ่มโดยตรง</span>
                      )}
                    </td>
                    <td className="p-3">
                      {activeBorrow ? (
                        <Link
                          href={`/dashboard/history/borrow/${activeBorrow.id}`}
                          className="text-blue-600 dark:text-blue-400 hover:underline text-xs sm:text-sm"
                        >
                          {borrowerName || "ดูรายการยืม"}
                          {activeBorrow.borrower?.codeNumber
                            ? ` (${activeBorrow.borrower.codeNumber})`
                            : ""}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="p-3 text-xs text-muted-foreground">
                      {copy.note || "-"}
                    </td>
                    <td className="p-3 text-right">
                      {copy.status === "BORROWED" ? (
                        <span className="text-xs text-muted-foreground">
                          ต้องรับคืนก่อน
                        </span>
                      ) : (
                        <select
                          aria-label={`เปลี่ยนสถานะ ${copy.copyCode}`}
                          value={copy.status}
                          disabled={updatingId === copy.id}
                          onChange={(e) => handleStatusChange(copy.id, e.target.value)}
                          className="h-8 rounded-md border bg-background px-2 text-xs"
                        >
                          <option value="AVAILABLE">พร้อมให้ยืม</option>
                          <option value="DAMAGED">ชำรุด</option>
                          <option value="LOST">สูญหาย</option>
                        </select>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            แสดง {pageStartIndex + 1}-
            {Math.min(pageStartIndex + PAGE_SIZE, filteredCopies.length)} จาก{" "}
            {filteredCopies.length} รายการ
          </p>
          <nav aria-label="เปลี่ยนหน้ารายการหนังสือรายเล่ม">
            <ul className="flex items-center gap-1">
              <li>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label="หน้าก่อนหน้า"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  ก่อนหน้า
                </Button>
              </li>
              {pageNumbers.map((pageNumber, index) => (
                <li key={`${pageNumber}-${index}`}>
                  {pageNumber === "..." ? (
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-8 items-center justify-center text-muted-foreground"
                    >
                      ...
                    </span>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant={currentPage === pageNumber ? "default" : "outline"}
                      aria-label={`หน้า ${pageNumber}`}
                      aria-current={currentPage === pageNumber ? "page" : undefined}
                      onClick={() => setPage(pageNumber)}
                    >
                      {pageNumber}
                    </Button>
                  )}
                </li>
              ))}
              <li>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label="หน้าถัดไป"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  ถัดไป
                </Button>
              </li>
            </ul>
          </nav>
        </div>
      )}

      <BookCopyLabelsModal
        isOpen={showLabelsModal}
        onClose={() => setShowLabelsModal(false)}
        copies={filteredCopies.map((c) => ({
          ...c,
          bookTitle: book.title,
          callNumber: book.callNumber,
        }))}
        title={`ป้ายรหัสหนังสือ: ${book.title}`}
      />
    </div>
  );
}
