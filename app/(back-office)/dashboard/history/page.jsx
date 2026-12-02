"use client";
import DataTable from "@/components/backoffice/data-table-components/DataTable";
import { getData } from "@/lib/getData";
import { columns } from "./columns";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import PageHeaderNoAdd from "@/components/backoffice/PageHeaderNoAdd";
import ExportReportButton from "@/components/backoffice/ExportReportButton";
import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";

export default function Page() {
  const router = useRouter();
  const { data: borrows, isLoading: isBorrowsLoading } = useQuery({
    queryKey: ["borrows"],
    queryFn: () => getData("admin/borrows"),
  });

  // Filter state
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [scanCode, setScanCode] = useState("");
  const [lookingUp, setLookingUp] = useState(false);

  const handleLookupByCode = async (event) => {
    event.preventDefault();
    const trimmed = scanCode.trim();
    if (!trimmed) return;
    setLookingUp(true);
    try {
      const res = await fetch(
        `/api/admin/book-copies/lookup?code=${encodeURIComponent(trimmed)}`
      );
      const result = await res.json();
      if (!res.ok) {
        toast.error(result.message || "ไม่พบรหัสหนังสือนี้");
        return;
      }
      if (result.activeBorrow?.id) {
        router.push(`/dashboard/history/borrow/${result.activeBorrow.id}`);
      } else {
        toast(
          `เล่มรหัส ${result.copyCode} (${result.book?.title || ""}) สถานะ: ${result.status}`
        );
        router.push(`/dashboard/books/${result.bookId}/copies`);
      }
    } catch {
      toast.error("ไม่สามารถค้นหารหัสหนังสือได้");
    } finally {
      setLookingUp(false);
    }
  };

  const statuses = [
    { value: "ALL", label: "ทั้งหมด" },
    { value: "BORROWED", label: "กำลังยืม" },
    { value: "RETURNED", label: "ส่งคืนแล้ว" },
    { value: "OVERDUE", label: "เกินกำหนด" },
    { value: "LOST", label: "สูญหาย" },
  ];

  const filteredBorrows = useMemo(() => {
    if (!borrows) return [];
    return borrows.filter((borrow) => {
      const matchesStatus =
        statusFilter === "ALL" || borrow.status === statusFilter;
      const matchesBranch =
        branchFilter === "ALL" || borrow.borrower?.branch === branchFilter;
      return matchesStatus && matchesBranch;
    });
  }, [borrows, statusFilter, branchFilter]);

  const branches = useMemo(
    () =>
      [
        ...new Set(
          (borrows || [])
            .map((borrow) => borrow.borrower?.branch)
            .filter(Boolean)
        ),
      ]
        .sort((a, b) => a.localeCompare(b, "th")),
    [borrows]
  );

  return (
    <div>
      {/* Header พร้อมปุ่มออกรายงานในกล่องเดียวกัน */}
      <PageHeaderNoAdd loading={isBorrowsLoading} heading="ประวัติการยืมหนังสือ">
        <ExportReportButton
          data={filteredBorrows}
          filenamePrefix="รายงานการยืม"
        />
        <Link href="/dashboard/reservations">
          <Button size="sm" variant="outline">
            จัดการการจอง
          </Button>
        </Link>
      </PageHeaderNoAdd>

      {/* Scan / lookup book copy code for fast return */}
      <form
        onSubmit={handleLookupByCode}
        className="flex flex-wrap items-center gap-2 mb-3 p-3 rounded-sm border bg-muted/20"
      >
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={scanCode}
            onChange={(e) => setScanCode(e.target.value)}
            placeholder="สแกน / กรอกรหัสเล่มเพื่อรับคืน เช่น B001-001"
            className="pl-9 h-9 font-mono text-xs sm:text-sm"
          />
        </div>
        <Button type="submit" size="sm" disabled={!scanCode.trim() || lookingUp}>
          {lookingUp ? "กำลังค้นหา..." : "ค้นหา / รับคืนด้วยรหัสเล่ม"}
        </Button>
      </form>

      {/* Status filter buttons */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {statuses.map((s) => (
          <Button
            key={s.value}
            variant={statusFilter === s.value ? "default" : "outline"}
            size="sm"
            onClick={() => setStatusFilter(s.value)}
          >
            {s.label}
            {s.value !== "ALL" && borrows && (
              <span className="ml-1 text-xs opacity-70">
                ({borrows.filter((b) =>
                  (branchFilter === "ALL" || b.borrower?.branch === branchFilter) &&
                  b.status === s.value
                ).length})
              </span>
            )}
            {s.value === "ALL" && borrows && (
              <span className="ml-1 text-xs opacity-70">
                ({borrows.filter((b) =>
                  branchFilter === "ALL" || b.borrower?.branch === branchFilter
                ).length})
              </span>
            )}
          </Button>
        ))}
        <label className="flex items-center gap-2 text-sm">
          <span>สาขา</span>
          <select
            aria-label="กรองรายการคืนตามสาขา"
            className="h-9 min-w-40 rounded-md border border-input bg-background px-3 text-sm"
            value={branchFilter}
            onChange={(event) => {
              const branch = event.target.value;
              setBranchFilter(branch);
              if (branch !== "ALL") setStatusFilter("RETURNED");
            }}
          >
            <option value="ALL">ทุกสาขา</option>
            {branches.map((branch) => (
              <option key={branch} value={branch}>
                {branch}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="py-2">
        {isBorrowsLoading ? (
          <Skeleton className="w-full h-96 mb-2" />
        ) : (
          <DataTable
            data={filteredBorrows}
            columns={columns}
            filterKeys={["borrowerName", "bookTitle", "bookCopyCode", "borrowDate"]}
          />
        )}
      </div>
    </div>
  );
}
