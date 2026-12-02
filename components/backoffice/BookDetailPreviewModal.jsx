"use client";

import React from "react";
import Image from "next/image";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen } from "lucide-react";

export default function BookDetailPreviewModal({ isOpen, onClose, book }) {
  if (!book) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            <span>รายละเอียดหนังสือ</span>
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col sm:flex-row gap-4 py-2">
          <div className="w-full sm:w-36 shrink-0">
            {book.imageUrl ? (
              <Image
                src={book.imageUrl}
                alt={book.title || "book cover"}
                width={180}
                height={240}
                className="w-full sm:w-36 h-48 object-cover rounded-md border"
              />
            ) : (
              <div className="w-full sm:w-36 h-48 rounded-md border bg-muted flex items-center justify-center">
                <BookOpen className="w-8 h-8 text-muted-foreground" />
              </div>
            )}
          </div>

          <div className="flex-1 space-y-2 text-sm">
            <h3 className="text-base font-bold leading-snug">{book.title}</h3>
            <div className="flex flex-wrap gap-1.5">
              {book.isNewBook ? (
                <Badge className="bg-blue-600/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                  หนังสือใหม่ (เพิ่มเข้าคลังเมื่อรับของ)
                </Badge>
              ) : null}
              {book.category?.title || book.categoryTitle ? (
                <Badge variant="secondary">
                  {book.category?.title || book.categoryTitle}
                </Badge>
              ) : null}
              {!book.isNewBook && (
                <Badge
                  variant="outline"
                  className={
                    Number(book.remaining) > 0
                      ? "border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                      : "border-red-500/30 text-red-700 dark:text-red-300"
                  }
                >
                  คงเหลือ {book.remaining ?? 0} / {book.quantity ?? 0} เล่ม
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-1 pt-1 text-xs sm:text-sm">
              <p>
                <span className="text-muted-foreground">ผู้แต่ง:</span>{" "}
                <span className="font-medium">{book.author || "-"}</span>
              </p>
              <p>
                <span className="text-muted-foreground">ราคา:</span>{" "}
                <span className="font-medium">
                  {(book.price ?? 0).toLocaleString()} บาท
                </span>
              </p>
              <p>
                <span className="text-muted-foreground">ISBN:</span>{" "}
                <span className="font-mono">{book.isbn || "-"}</span>
              </p>
              <p>
                <span className="text-muted-foreground">เลขหมู่:</span>{" "}
                <span className="font-mono">{book.callNumber || "-"}</span>
              </p>
            </div>

            <div className="pt-2 border-t">
              <p className="text-xs font-medium text-muted-foreground mb-1">
                คำอธิบาย / รายละเอียด
              </p>
              <p className="text-xs sm:text-sm whitespace-pre-line text-muted-foreground max-h-40 overflow-y-auto">
                {book.description || "ไม่มีคำอธิบายเพิ่มเติม"}
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            ปิด
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
