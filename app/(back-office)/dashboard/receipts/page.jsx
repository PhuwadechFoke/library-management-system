"use client";

import { useState } from "react";
import Link from "next/link";
import moment from "moment";
import "moment/locale/th";
import { useQuery } from "@tanstack/react-query";
import { Eye, QrCode } from "lucide-react";
import PageHeader from "@/components/backoffice/PageHeader";
import BookCopyLabelsModal from "@/components/backoffice/BookCopyLabelsModal";
import BookDetailPreviewModal from "@/components/backoffice/BookDetailPreviewModal";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getData } from "@/lib/getData";
import { resolveOrderItemBookDisplay } from "@/lib/orderHelpers.mjs";

moment.locale("th");

export default function ReceiptsPage() {
  const [selectedReceiptForLabels, setSelectedReceiptForLabels] = useState(null);
  const [previewBook, setPreviewBook] = useState(null);

  const { data: receipts, isLoading } = useQuery({
    queryKey: ["receipts"],
    queryFn: () => getData("admin/receipts"),
  });

  return (
    <div>
      <PageHeader
        loading={isLoading}
        heading="รายการรับเข้าหนังสือ"
        linkTitle="รับหนังสือเข้า"
        href="/dashboard/receipts/new"
      />
      {isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <div className="overflow-x-auto rounded-sm border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left bg-muted/40">
                <th className="p-3">เลขที่ใบสั่งซื้อ</th>
                <th className="p-3">ผู้จัดจำหน่าย</th>
                <th className="p-3">รายการหนังสือ</th>
                <th className="p-3">รหัสเล่มที่สร้าง</th>
                <th className="p-3">วันที่รับเข้า</th>
                <th className="p-3 text-right">ป้ายรหัส QR</th>
              </tr>
            </thead>
            <tbody>
              {receipts?.length ? (
                receipts.map((receipt) => {
                  const copiesCount = receipt.copies?.length || 0;
                  return (
                    <tr key={receipt.id} className="border-b">
                      <td className="p-3">
                        <Link
                          className="text-blue-600 dark:text-blue-400 hover:underline font-mono"
                          href={`/dashboard/orders/${receipt.orderId}`}
                        >
                          {receipt.order.orderNumber}
                        </Link>
                      </td>
                      <td className="p-3">{receipt.order.supplierName || "ไม่ระบุ"}</td>
                      <td className="p-3">
                        <div className="flex flex-col gap-1">
                          {receipt.order.items.map((item) => {
                            const displayBook = resolveOrderItemBookDisplay(item);
                            return (
                              <div key={item.id} className="flex items-center gap-2">
                                <span>
                                  {displayBook?.title} × {item.quantity}
                                </span>
                                {displayBook && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewBook(displayBook)}
                                    className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    <Eye className="w-3 h-3" />
                                    ดูรายละเอียด
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </td>
                      <td className="p-3">
                        {copiesCount > 0 ? (
                          <div className="space-y-1">
                            <Badge variant="secondary">{copiesCount} เล่ม</Badge>
                            <p className="text-[11px] font-mono text-muted-foreground">
                              {receipt.copies[0].copyCode}
                              {copiesCount > 1
                                ? ` – ${receipt.copies[copiesCount - 1].copyCode}`
                                : ""}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="p-3">{moment(receipt.receivedAt).format("lll")}</td>
                      <td className="p-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={copiesCount === 0}
                          onClick={() => setSelectedReceiptForLabels(receipt)}
                          className="gap-1.5"
                        >
                          <QrCode className="w-4 h-4" />
                          ดู / พิมพ์ QR
                        </Button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-muted-foreground">
                    ยังไม่มีรายการรับเข้า
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <BookCopyLabelsModal
        isOpen={!!selectedReceiptForLabels}
        onClose={() => setSelectedReceiptForLabels(null)}
        copies={selectedReceiptForLabels?.copies || []}
        title={`รหัสหนังสือใบสั่งซื้อ ${selectedReceiptForLabels?.order?.orderNumber || ""}`}
      />

      <BookDetailPreviewModal
        isOpen={!!previewBook}
        onClose={() => setPreviewBook(null)}
        book={previewBook}
      />
    </div>
  );
}
