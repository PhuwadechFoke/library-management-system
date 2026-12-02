"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { BookOpen, CheckCircle2, Eye, QrCode } from "lucide-react";
import FormHeader from "@/components/backoffice/FormHeader";
import BookDetailPreviewModal from "@/components/backoffice/BookDetailPreviewModal";
import BookCopyLabelsModal from "@/components/backoffice/BookCopyLabelsModal";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getData } from "@/lib/getData";
import { resolveOrderItemBookDisplay } from "@/lib/orderHelpers.mjs";

function NewReceiptContent() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const initialOrderId = searchParams.get("orderId") || "";

  const [orderId, setOrderId] = useState(initialOrderId);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [previewBook, setPreviewBook] = useState(null);
  const [receiveResult, setReceiveResult] = useState(null);
  const [showLabelsModal, setShowLabelsModal] = useState(false);

  const { data: orders, isLoading } = useQuery({
    queryKey: ["orders"],
    queryFn: () => getData("admin/orders"),
  });

  const confirmedOrders = useMemo(
    () => (orders || []).filter((order) => order.status === "CONFIRMED" && !order.receipt),
    [orders]
  );

  useEffect(() => {
    if (initialOrderId && confirmedOrders.some((o) => o.id === initialOrderId)) {
      setOrderId(initialOrderId);
    }
  }, [initialOrderId, confirmedOrders]);

  const selectedOrder = confirmedOrders.find((order) => order.id === orderId);
  const totalCopiesToCreate = useMemo(
    () => (selectedOrder?.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0),
    [selectedOrder]
  );

  const receive = async (event) => {
    event.preventDefault();
    if (!session?.user?.id) return toast.error("ไม่พบผู้รับเข้า");
    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, receivedById: session.user.id, note }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message);
      toast.success(result.message || "รับหนังสือเข้าและสร้างรหัสเล่มแล้ว");
      setReceiveResult({
        orderNumber: result.orderNumber || selectedOrder?.orderNumber,
        orderId,
        generatedCopies: result.generatedCopies || [],
      });
      setOrderId("");
      setNote("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["receipts"] }),
        queryClient.invalidateQueries({
          queryKey: ["pending-book-receipt-count"],
        }),
        queryClient.invalidateQueries({ queryKey: ["books"] }),
      ]);
    } catch (error) {
      toast.error(error.message || "ไม่สามารถรับหนังสือเข้าได้");
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <>
        <FormHeader title="รับหนังสือเข้า" loading />
        <Skeleton className="h-96 w-full" />
      </>
    );
  }

  return (
    <div className="space-y-6">
      <FormHeader title="รับหนังสือเข้า" />

      {receiveResult && (
        <div className="rounded-sm border border-emerald-500/40 bg-emerald-500/5 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h3 className="font-semibold text-base">
                  รับหนังสือเข้าคลังเรียบร้อย (ใบสั่งซื้อ {receiveResult.orderNumber})
                </h3>
                <p className="text-sm text-muted-foreground">
                  ระบบสร้างรหัสหนังสือเฉพาะเล่มจำนวน{" "}
                  <span className="font-semibold text-foreground">
                    {receiveResult.generatedCopies.length}
                  </span>{" "}
                  เล่มเรียบร้อยแล้ว
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => setShowLabelsModal(true)}
                className="gap-1.5"
              >
                <QrCode className="w-4 h-4" />
                พิมพ์ QR รหัสเล่มทั้งหมด ({receiveResult.generatedCopies.length})
              </Button>
              <Link href={`/dashboard/orders/${receiveResult.orderId}`}>
                <Button type="button" variant="outline">
                  ดูใบสั่งซื้อ
                </Button>
              </Link>
              <Link href="/dashboard/receipts">
                <Button type="button" variant="outline">
                  ไปหน้ารายการรับเข้า
                </Button>
              </Link>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto rounded-sm border bg-card">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted">
                <tr className="border-b text-left">
                  <th className="py-2 px-3">#</th>
                  <th className="py-2 px-3">รหัสเล่ม (Copy Code)</th>
                  <th className="py-2 px-3">ชื่อหนังสือ</th>
                  <th className="py-2 px-3">เลขหมู่</th>
                </tr>
              </thead>
              <tbody>
                {receiveResult.generatedCopies.map((copy, index) => (
                  <tr key={copy.id} className="border-b">
                    <td className="py-1.5 px-3 text-muted-foreground">{index + 1}</td>
                    <td className="py-1.5 px-3 font-mono font-semibold">{copy.copyCode}</td>
                    <td className="py-1.5 px-3">{copy.book?.title || "-"}</td>
                    <td className="py-1.5 px-3 font-mono text-xs text-muted-foreground">
                      {copy.book?.callNumber || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <form onSubmit={receive} className="space-y-5 rounded-sm border p-4 sm:p-6">
        <label className="block text-sm font-medium">
          ใบสั่งซื้อที่ยืนยันแล้ว
          <select
            className="mt-1 flex h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={orderId}
            onChange={(event) => setOrderId(event.target.value)}
            required
          >
            <option value="">เลือกใบสั่งซื้อ</option>
            {confirmedOrders.map((order) => {
              const totalQty = (order.items || []).reduce((s, i) => s + (i.quantity || 0), 0);
              return (
                <option key={order.id} value={order.id}>
                  {order.orderNumber} — {order.supplierName || "ไม่ระบุผู้จัดจำหน่าย"} ({totalQty} เล่ม)
                </option>
              );
            })}
          </select>
        </label>

        {selectedOrder && (
          <div className="rounded-md border bg-muted/40 p-4 text-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">
                รายการหนังสือที่จะรับเข้าคลัง ({selectedOrder.items?.length || 0} รายการ)
              </p>
              <Badge variant="secondary">
                ระบบจะสร้างรหัสเล่มใหม่ที่ไม่ซ้ำกันอัตโนมัติ {totalCopiesToCreate} รหัส
              </Badge>
            </div>

            <div className="space-y-2">
              {selectedOrder.items.map((item) => {
                const displayBook = resolveOrderItemBookDisplay(item);
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card p-3"
                  >
                    <div className="flex items-center gap-3">
                      {displayBook?.imageUrl ? (
                        <Image
                          src={displayBook.imageUrl}
                          alt={displayBook.title}
                          width={48}
                          height={64}
                          className="w-12 h-16 object-cover rounded border shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-16 rounded border bg-muted flex items-center justify-center shrink-0">
                          <BookOpen className="w-4 h-4 text-muted-foreground" />
                        </div>
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{displayBook?.title}</p>
                          {displayBook?.isNewBook && (
                            <Badge className="bg-blue-600/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 text-[10px]">
                              หนังสือใหม่ (เพิ่มเข้าคลังอัตโนมัติ)
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          ผู้แต่ง: {displayBook?.author || "-"} · หมวด:{" "}
                          {displayBook?.category?.title || "-"}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono">
                          ISBN: {displayBook?.isbn || "-"} · เลขหมู่:{" "}
                          {displayBook?.callNumber || "-"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                          +{item.quantity} เล่ม
                        </p>
                        <p className="text-xs text-muted-foreground">
                          ราคา {(item.unitPrice || 0).toLocaleString()} บ./เล่ม
                        </p>
                      </div>
                      {displayBook && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setPreviewBook(displayBook)}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          รายละเอียด
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!confirmedOrders.length && (
          <p className="text-sm text-muted-foreground">
            ยังไม่มีใบสั่งซื้อที่ยืนยันแล้ว กรุณายืนยันใบสั่งซื้อก่อนรับเข้า
          </p>
        )}

        <label className="block text-sm font-medium">
          หมายเหตุการรับเข้า
          <Textarea
            className="mt-1"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="เช่น ตรวจรับครบถ้วน สภาพสมบูรณ์"
          />
        </label>
        <div className="flex justify-end">
          <Button type="submit" disabled={!orderId || submitting}>
            {submitting ? "กำลังบันทึกและสร้างรหัสเล่ม..." : "ยืนยันรับเข้าและสร้างรหัสเล่ม"}
          </Button>
        </div>
      </form>

      <BookDetailPreviewModal
        isOpen={!!previewBook}
        onClose={() => setPreviewBook(null)}
        book={previewBook}
      />

      <BookCopyLabelsModal
        isOpen={showLabelsModal}
        onClose={() => setShowLabelsModal(false)}
        copies={receiveResult?.generatedCopies || []}
        title={`ป้ายรหัสหนังสือใบสั่งซื้อ ${receiveResult?.orderNumber || ""}`}
      />
    </div>
  );
}

export default function NewReceiptPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <NewReceiptContent />
    </Suspense>
  );
}
