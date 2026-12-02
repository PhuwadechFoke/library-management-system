"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import TitleColumn from "@/components/backoffice/data-table-columns/TitleColumn";
import DateCreatedColumn from "@/components/backoffice/data-table-columns/DateCreatedColumn";
import DateCreatedColumnCell from "@/components/backoffice/data-table-columns/DateCreatedColumnCell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { makeDeleteRequest, makePostRequest } from "@/lib/apiRequest";
import { queryClient } from "@/lib/react-query-client";
import { useDispatch } from "react-redux";
import { useSession } from "next-auth/react";
import { Trash2, CheckCircle, BookOpen } from "lucide-react";

function ActionsCell({ row }) {
  const dispatch = useDispatch();
  const { data: session } = useSession();
  const approverId = session?.user?.id;
  const reservation = row.original;
  const availableCopies = reservation.availableCopies || [];

  const [showConfirm, setShowConfirm] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [selectedCopyId, setSelectedCopyId] = useState(
    availableCopies[0]?.id || ""
  );
  const [scanCode, setScanCode] = useState("");

  useEffect(() => {
    if (availableCopies.length > 0 && !availableCopies.some((c) => c.id === selectedCopyId)) {
      setSelectedCopyId(availableCopies[0].id);
    }
  }, [availableCopies, selectedCopyId]);

  const onSuccess = () => {
    queryClient.invalidateQueries(["reservations"]);
    queryClient.invalidateQueries(["borrows"]);
    queryClient.invalidateQueries(["books"]);
  };

  const handleConfirm = () => {
    makePostRequest(
      `api/admin/reservations/${reservation.id}/confirm`,
      {
        approverId,
        bookCopyId: selectedCopyId || undefined,
        copyCode: scanCode.trim() || undefined,
      },
      "การยืม",
      onSuccess,
      () => {},
      dispatch
    );
    setShowConfirm(false);
  };

  const handleCancel = () => {
    makeDeleteRequest(
      `api/admin/reservations/${reservation.id}`,
      {},
      "การจอง",
      onSuccess,
      () => {},
      dispatch
    );
    setShowCancel(false);
  };

  return (
    <>
      <div className="flex gap-2">
        <Button
          variant="default"
          size="sm"
          className="bg-green-600 hover:bg-green-700 text-white"
          onClick={() => setShowConfirm(true)}
        >
          <CheckCircle className="w-4 h-4 mr-1" /> ยืนยันการยืม
        </Button>
        <Button variant="outline" size="sm" onClick={() => setShowCancel(true)}>
          <Trash2 className="w-4 h-4 mr-1 text-red-500" /> ยกเลิก
        </Button>
      </div>

      <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>ยืนยันการยืมหนังสือ</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p>
              ยืนยันการยืม{" "}
              <span className="font-semibold">
                &quot;{reservation.bookTitle || reservation.book?.title}&quot;
              </span>{" "}
              ให้ <span className="font-semibold">{reservation.borrowerName}</span>
            </p>
            <div className="space-y-2 rounded-md border p-3 bg-muted/30">
              <label className="block text-xs font-medium">
                เลือกรหัสเล่มที่จะส่งมอบให้ผู้ยืม
                <select
                  value={selectedCopyId}
                  onChange={(e) => setSelectedCopyId(e.target.value)}
                  className="mt-1 flex h-9 w-full rounded-md border bg-background px-2 text-xs font-mono"
                >
                  {availableCopies.length === 0 ? (
                    <option value="">ไม่พบเล่มที่พร้อมให้ยืม</option>
                  ) : (
                    availableCopies.map((copy) => (
                      <option key={copy.id} value={copy.id}>
                        {copy.copyCode}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label className="block text-xs font-medium">
                หรือสแกน/พิมพ์รหัสเล่มโดยตรง
                <Input
                  value={scanCode}
                  onChange={(e) => {
                    const v = e.target.value;
                    setScanCode(v);
                    const match = availableCopies.find(
                      (c) => c.copyCode.toUpperCase() === v.trim().toUpperCase()
                    );
                    if (match) setSelectedCopyId(match.id);
                  }}
                  placeholder="เช่น B001-001"
                  className="mt-1 h-8 text-xs font-mono"
                />
              </label>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowConfirm(false)}>
              ยกเลิก
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={!selectedCopyId && !scanCode.trim()}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              ยืนยันการยืม
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={showCancel}
        title="ยกเลิกการจอง"
        description={`ยืนยันยกเลิกการจอง "${reservation.bookTitle || reservation.book?.title}" นี้?`}
        confirmText="ยกเลิกการจอง"
        variant="danger"
        onConfirm={handleCancel}
        onCancel={() => setShowCancel(false)}
      />
    </>
  );
}

export const columns = [
  {
    accessorKey: "bookImageUrl",
    header: "รูปภาพ",
    cell: ({ row }) => {
      const imageUrl = row.original.bookImageUrl || row.original.book?.imageUrl;
      return imageUrl ? (
        <Image
          src={imageUrl}
          alt={row.original.bookTitle || "book"}
          width={60}
          height={60}
          className="rounded-sm object-cover w-14 h-16"
        />
      ) : (
        <div className="w-14 h-16 bg-muted rounded-sm flex items-center justify-center">
          <BookOpen className="w-6 h-6 text-muted-foreground" />
        </div>
      );
    },
  },
  {
    accessorKey: "bookTitle",
    header: ({ column }) => (
      <TitleColumn column={column} title="ชื่อหนังสือ" className="-m-4 min-w-60" />
    ),
    cell: ({ row }) => row.original.bookTitle || row.original.book?.title || "-",
  },
  {
    accessorKey: "borrowerName",
    header: ({ column }) => <TitleColumn column={column} title="ผู้จอง" />,
    cell: ({ row }) => row.original.borrowerName || "-",
  },
  {
    accessorKey: "borrowerPhoneNumber",
    header: ({ column }) => <TitleColumn column={column} title="เบอร์โทร" />,
    cell: ({ row }) => row.original.borrowerPhoneNumber || "-",
  },
  {
    accessorKey: "numberOfDays",
    header: ({ column }) => <TitleColumn column={column} title="ต้องการยืม" />,
    cell: ({ row }) => (
      <span className="font-semibold">{row.original.numberOfDays ?? 3} วัน</span>
    ),
  },
  {
    accessorKey: "isRead",
    header: ({ column }) => <TitleColumn column={column} title="สถานะ" />,
    cell: ({ row }) =>
      row.original.isRead ? (
        <span className="text-green-600 dark:text-green-500 font-semibold">อ่านแล้ว</span>
      ) : (
        <span className="text-red-600 dark:text-red-500 font-semibold">ใหม่</span>
      ),
  },
  {
    accessorKey: "createdAt",
    header: ({ column }) => <DateCreatedColumn column={column} title="วันที่จอง" />,
    cell: ({ row }) => <DateCreatedColumnCell row={row} accessorKey="createdAt" />,
  },
  {
    header: "จัดการ",
    id: "actions",
    cell: ({ row }) => <ActionsCell row={row} />,
  },
];