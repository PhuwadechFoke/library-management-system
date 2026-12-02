"use client";

import React, { useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, QrCode } from "lucide-react";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export default function BookCopyLabelsModal({
  isOpen,
  onClose,
  copies = [],
  title = "ป้ายรหัสหนังสือ (QR Code)",
}) {
  const gridRef = useRef(null);

  const handlePrint = () => {
    if (!gridRef.current) return;
    const printWindow = window.open("", "_blank", "width=960,height=720");
    if (!printWindow) {
      window.print();
      return;
    }

    const cardsHtml = gridRef.current.innerHTML;
    printWindow.document.write(`<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: sans-serif; margin: 16px; color: #111827; background: #fff; }
    h1 { font-size: 16px; margin: 0 0 12px 0; }
    .labels-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }
    .label-card {
      border: 1px solid #d1d5db;
      border-radius: 6px;
      padding: 10px;
      text-align: center;
      page-break-inside: avoid;
      break-inside: avoid;
      background: #fff;
    }
    .label-title {
      font-size: 11px;
      font-weight: 600;
      margin-bottom: 6px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .label-qr {
      display: inline-block;
      padding: 4px;
      background: #fff;
    }
    .label-code {
      font-family: monospace;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.04em;
      margin-top: 4px;
    }
    .label-call {
      font-size: 10px;
      color: #4b5563;
      margin-top: 2px;
    }
    @media print {
      body { margin: 8mm; }
    }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)} (${copies.length} เล่ม)</h1>
  <div class="labels-grid">${cardsHtml}</div>
  <script>
    window.onload = function () {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`);
    printWindow.document.close();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-primary" />
            <span>
              {title} ({copies.length} เล่ม)
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="overflow-y-auto pr-1 flex-1">
          {copies.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">
              ไม่มีรายการรหัสหนังสือสำหรับพิมพ์
            </p>
          ) : (
            <div
              ref={gridRef}
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 py-2"
            >
              {copies.map((copy) => {
                const bookTitle = copy.book?.title || copy.bookTitle || "หนังสือ";
                const callNumber = copy.book?.callNumber || copy.callNumber || "";
                return (
                  <div
                    key={copy.id || copy.copyCode}
                    className="label-card border rounded-md p-3 text-center bg-white text-slate-900 flex flex-col items-center justify-between"
                  >
                    <div
                      className="label-title text-xs font-semibold w-full truncate mb-2"
                      title={bookTitle}
                    >
                      {bookTitle}
                    </div>
                    <div className="label-qr bg-white p-1 rounded">
                      <QRCodeSVG
                        value={copy.copyCode}
                        size={84}
                        bgColor="#ffffff"
                        fgColor="#000000"
                        level="M"
                      />
                    </div>
                    <div className="label-code font-mono text-xs font-bold mt-2 tracking-wide">
                      {copy.copyCode}
                    </div>
                    {callNumber ? (
                      <div className="label-call text-[10px] text-slate-500 mt-0.5">
                        เลขหมู่: {callNumber}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 pt-3 border-t">
          <Button type="button" variant="outline" onClick={onClose}>
            ปิด
          </Button>
          <Button
            type="button"
            onClick={handlePrint}
            disabled={copies.length === 0}
            className="gap-2"
          >
            <Printer className="w-4 h-4" />
            พิมพ์ป้ายรหัสทั้งหมด
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
