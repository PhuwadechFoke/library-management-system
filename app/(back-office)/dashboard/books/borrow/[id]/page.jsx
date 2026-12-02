"use client";
import DataTable from "@/components/backoffice/data-table-components/DataTable";
import { Skeleton } from "@/components/ui/skeleton";
import { getData } from "@/lib/getData";
import { useQuery } from "@tanstack/react-query";
import { BookMarked, Check, CheckCircle2, QrCode, Search, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React from "react";
import { columns } from "./columns";
import { useDispatch, useSelector } from "react-redux";
import { useSession } from "next-auth/react";

import { addDays, differenceInDays, format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { DateRange } from "react-day-picker";
import { th } from "date-fns/locale"; 

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { FINE_RATE } from "@/lib/constants";

import Swal from "sweetalert2";
import { isLoading } from "@/redux/slices/loadingFullScreenSlice";
import toast from "react-hot-toast";
import LocalizedText from "@/components/frontend/LocalizedText";

export default function page({ params: { id } }) {
  const router = useRouter();
  const dispatch = useDispatch();
  const userId = useSelector((store) => store.selectBorrowUser.userId);
  const { data: admin } = useSession();
  const adminId = admin?.user?.id;
  const adminName = admin?.user?.username;

  const [date, setDate] = React.useState({
    from: new Date(),
    to: addDays(new Date(), 3),
  });
  const [selectedCopyId, setSelectedCopyId] = React.useState("");
  const [copyScanCode, setCopyScanCode] = React.useState("");

  const numberOfDays =
    date?.from && date?.to
      ? Math.round(differenceInDays(date.to, date.from))
      : 0;

  // ดึงข้อมูลหนังสือ
  const {
    data: book,
    isLoading: isBookLoading,
    error: bookError,
  } = useQuery({
    queryKey: ["book", id],
    queryFn: () => getData(`admin/books/${id}`),
  });

  const availableCopies = React.useMemo(
    () => (book?.copies || []).filter((c) => c.status === "AVAILABLE"),
    [book]
  );

  React.useEffect(() => {
    if (availableCopies.length > 0) {
      setSelectedCopyId((prev) =>
        availableCopies.some((c) => c.id === prev) ? prev : availableCopies[0].id
      );
    } else {
      setSelectedCopyId("");
    }
  }, [availableCopies]);

  const selectedCopy = React.useMemo(
    () => availableCopies.find((c) => c.id === selectedCopyId) || null,
    [availableCopies, selectedCopyId]
  );

  const filteredAvailableCopies = React.useMemo(() => {
    const q = copyScanCode.trim().toUpperCase();
    if (!q) return availableCopies;
    return availableCopies.filter((c) => c.copyCode.toUpperCase().includes(q));
  }, [availableCopies, copyScanCode]);

  const scanFeedback = React.useMemo(() => {
    const q = copyScanCode.trim().toUpperCase();
    if (!q) return null;
    const availableMatch = availableCopies.find(
      (c) => c.copyCode.toUpperCase() === q
    );
    if (availableMatch) {
      return {
        type: "success",
        text: `พบรหัส ${availableMatch.copyCode} พร้อมให้ยืม`,
      };
    }
    const unavailableMatch = (book?.copies || []).find(
      (c) => c.copyCode.toUpperCase() === q
    );
    if (unavailableMatch) {
      return {
        type: "error",
        text: `รหัส ${unavailableMatch.copyCode} ไม่พร้อมให้ยืม (สถานะ: ${unavailableMatch.status})`,
      };
    }
    if (filteredAvailableCopies.length === 0) {
      return {
        type: "warning",
        text: `ไม่พบรหัสที่ตรงกับ "${q}"`,
      };
    }
    return null;
  }, [copyScanCode, availableCopies, book, filteredAvailableCopies]);

  const handleScanCopyCode = (value) => {
    setCopyScanCode(value);
    const normalized = value.trim().toUpperCase();
    if (!normalized) return;
    const match = availableCopies.find((c) => c.copyCode.toUpperCase() === normalized);
    if (match) {
      setSelectedCopyId(match.id);
    }
  };

  // 🛠 แก้ไขจุดนี้: ใส่ Property Mapping ให้ถูกต้องตาม Spec ของ React Query
  const {
    data: users,
    isLoading: isUsersLoading,
    error: errorUsers,
  } = useQuery({
    queryKey: ["users"],
    queryFn: () => getData("admin/users"),
  });

  // 🛠 แก้ไขจุดนี้เช่นกัน: Mapping isLoading และ error ให้ถูกต้อง
  const {
    data: userDetail,
    isLoading: isUserDetailLoading,
    error: errorUserDetail,
  } = useQuery({
    queryKey: ["userDetail", userId],
    queryFn: () => getData(`admin/users/${userId}`),
    enabled: !!userId,
  });

  // 🛠 ป้องกันการเกิด NaN ระหว่างรอโหลดข้อมูล (ใส่ Fallback เป็น 0 ไว้ก่อน)
  const bookPrice = book?.price || 0; 
  const fineAmount = FINE_RATE?.DAY ? Math.round(bookPrice * FINE_RATE.DAY) : 0;

  const onSuccess = () => {
    router.push("/dashboard/history");
    router.refresh();
  };

  if (bookError) return <div> Error: {bookError.message}</div>;
  if (errorUsers) return <div> Error: {errorUsers.message}</div>;
  if (errorUserDetail) return <div> Error: {errorUserDetail.message}</div>;

  const onSubmit = async () => {
    // 🛠 เพิ่ม Safeguard ป้องกันกรณีผู้ใช้กดยกเลิกปฏิทินจนค่า date เป็น null/undefined
    if (!date || !date.from || !date.to) {
      toast.error("กรุณาเลือกช่วงเวลาการยืมหนังสือให้ถูกต้อง");
      return;
    }

    if (availableCopies.length > 0 && !selectedCopyId) {
      toast.error("กรุณาเลือกรหัสหนังสือเล่มที่ต้องการให้ยืม");
      return;
    }

    Swal.fire({
      title: "คุณแน่ใจมั้ย??",
      text: selectedCopy
        ? `ยืนยันการยืมหนังสือรหัส "${selectedCopy.copyCode}" ใช่หรือไม่!`
        : "คุณต้องการยืมหนังสือเล่มนี้ใช่หรือไม่!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "ใช่ ยืนยัน!",
      cancelButtonText: "ยกเลิก",
    }).then(async (result) => {
      if (result.isConfirmed) {
        window.scrollTo({ top: 0 });
        const data = {};
        data.bookId = id;
        data.bookCopyId = selectedCopyId || null;
        data.borrowerId = userId;
        data.approverId = adminId;
        data.borrowDate = date.from;
        data.dueDate = date.to;
        data.numberOfDays = numberOfDays;

        dispatch(isLoading(true));
        try {
          const res = await fetch("/api/admin/borrows", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
          });
          if (res.status === 400 || res.status === 404) {
            const data = await res.json();
            toast.error(data.message);
            dispatch(isLoading(false));
          }
          if (res.ok) {
            onSuccess();
            toast.success(`ทำการยืมหนังสือสำเร็จ`);
            dispatch(isLoading(false));
          }
        } catch (err) {
          toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์");
          dispatch(isLoading(false));
        }
      } else {
        dispatch(isLoading(false));
        router.refresh();
      }
    });
  };

  return (
    <div className="">
      {isBookLoading ? (
        <>
          <Skeleton className="sm:flex items-center justify-between py-6 sm:py-8 px-6 sm:px-12 mb-2"></Skeleton>
          <Skeleton className="w-full h-96 mb-2 " />
        </>
      ) : (
        <div className="">
          <div className="flex justify-between items-center py-4 sm:py-6 px-6 border rounded-sm sm:px-12 mb-2 ">
            <h2 className=" text-xl font-semibold"><LocalizedText value="ยืมหนังสือ" /></h2>
            <button
              className=" hover:text-red-500 transition-all"
              onClick={() => router.back()}
            >
              <X />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-6 w-full p-4 border rounded-sm sm:p-6 md:p-8 mx-auto ">
            <div className="col-span-1 w-full">
              {/* 🛠 ใส่ Optional Chaining เผื่อกรณียังโหลด object image ไม่เสร็จ */}
              <Image
                src={book?.imageUrl || "/placeholder.png"} 
                alt="Item image"
                width={1000}
                height={667}
                loading="lazy"
                className="w-full h-auto sm:h-80 object-cover rounded-sm"
              />
              <h2 className="text-xl font-semibold mt-2">{book?.title}</h2>
            </div>
            <div className="col-span-3">
              {isUsersLoading ? (
                <Skeleton className="w-full h-40 mb-2" />
              ) : (
                <DataTable
                  data={users || []}
                  columns={columns}
                  filterKeys={["fullName", "codeNumber"]}
                />
              )}
            </div>
          </div>
          {userId ? (
            <div className="w-full py-5 sm:py-7 px-5 sm:px-10 border rounded-xl bg-card shadow-sm my-3 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div>
                  <h2 className="text-xl font-semibold">
                    <LocalizedText value="รายละเอียดการยืม" />
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    ตรวจสอบข้อมูลผู้ยืม เลือกรหัสเล่มหนังสือ และกำหนดวันส่งคืน
                  </p>
                </div>
                {selectedCopy && (
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>รหัสเล่มที่เลือก:</span>
                    <span className="font-mono font-bold tracking-wide">
                      {selectedCopy.copyCode}
                    </span>
                  </div>
                )}
              </div>

              {isUserDetailLoading ? (
                <Skeleton className="w-full h-36 mb-2" />
              ) : (
                <div className="space-y-6">
                  {/* Card เลือกรหัสหนังสือรายเล่ม */}
                  <div className="rounded-xl border border-primary/20 bg-gradient-to-br from-muted/40 via-background to-muted/20 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                          <BookMarked className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-sm sm:text-base font-semibold">
                            เลือกรหัสเล่มหนังสือที่จะให้ยืม
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            สแกน QR / พิมพ์ค้นหารหัส หรือคลิกเลือกรหัสเล่มที่พร้อมให้บริการ
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          availableCopies.length > 0
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                        }
                      >
                        พร้อมให้ยืม {availableCopies.length} เล่ม
                      </Badge>
                    </div>

                    {availableCopies.length > 0 ? (
                      <>
                        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                          <div className="relative flex-1">
                            <QrCode className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              value={copyScanCode}
                              onChange={(e) => handleScanCopyCode(e.target.value)}
                              placeholder="สแกน QR หรือพิมพ์รหัสเล่ม เช่น B001-001"
                              className="pl-9 pr-9 h-10 font-mono text-sm bg-background"
                            />
                            {copyScanCode && (
                              <button
                                type="button"
                                onClick={() => setCopyScanCode("")}
                                aria-label="ล้างคำค้นหารหัสเล่ม"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          <select
                            aria-label="เลือกรหัสเล่มหนังสือ"
                            value={selectedCopyId}
                            onChange={(e) => setSelectedCopyId(e.target.value)}
                            className="h-10 sm:w-56 rounded-md border bg-background px-3 text-sm font-mono"
                          >
                            {availableCopies.map((copy) => (
                              <option key={copy.id} value={copy.id}>
                                {copy.copyCode}
                              </option>
                            ))}
                          </select>
                        </div>

                        {scanFeedback && (
                          <p
                            className={`text-xs font-medium ${
                              scanFeedback.type === "success"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : scanFeedback.type === "error"
                                ? "text-red-600 dark:text-red-400"
                                : "text-amber-600 dark:text-amber-400"
                            }`}
                          >
                            {scanFeedback.text}
                          </p>
                        )}

                        <div className="max-h-40 overflow-y-auto rounded-lg border bg-background/80 p-2.5">
                          {filteredAvailableCopies.length === 0 ? (
                            <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                              <Search className="w-4 h-4" />
                              <span>ไม่พบรหัสเล่มที่ตรงกับคำค้นหา</span>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                              {filteredAvailableCopies.map((copy) => {
                                const isSelected = copy.id === selectedCopyId;
                                return (
                                  <button
                                    key={copy.id}
                                    type="button"
                                    onClick={() => setSelectedCopyId(copy.id)}
                                    className={`group flex items-center justify-between gap-1.5 rounded-lg border px-3 py-2 text-xs font-mono transition-all ${
                                      isSelected
                                        ? "border-emerald-600 bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/20"
                                        : "border-border bg-card hover:border-primary/50 hover:bg-accent text-foreground"
                                    }`}
                                  >
                                    <span className="truncate font-semibold">
                                      {copy.copyCode}
                                    </span>
                                    {isSelected && (
                                      <Check className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="rounded-lg border border-red-500/30 bg-red-500/5 px-4 py-3 text-xs sm:text-sm text-red-600 dark:text-red-400">
                        ไม่มีเล่มหนังสือที่พร้อมให้ยืมในขณะนี้
                      </div>
                    )}
                  </div>

                  {/* รายละเอียด 3 คอลัมน์ */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 items-stretch gap-5 w-full">
                    <div className="rounded-lg border bg-muted/15 p-4 space-y-4">
                      <div className="space-y-1.5 text-sm">
                        <div className="text-base font-semibold mb-2 text-foreground">
                          ข้อมูลผู้ยืม
                        </div>
                        <div className="text-muted-foreground">
                          ชื่อ :{" "}
                          <span className="text-foreground font-medium">
                            {userDetail?.prefix} {userDetail?.fullName}
                          </span>
                        </div>
                        <div className="text-muted-foreground">
                          ระดับการศึกษา :{" "}
                          <span className="text-foreground">
                            {userDetail?.educationLevel} {userDetail?.educationYear}
                          </span>
                        </div>
                        <div className="text-muted-foreground">
                          รหัสนักศึกษา :{" "}
                          <span className="text-foreground font-mono">
                            {userDetail?.codeNumber || "-"}
                          </span>
                        </div>
                        <div className="text-muted-foreground">
                          เบอร์โทร :{" "}
                          <span className="text-foreground">
                            {userDetail?.phoneNumber || "-"}
                          </span>
                        </div>
                      </div>

                      <div className="border-t pt-3 space-y-1.5 text-sm">
                        <div className="text-base font-semibold mb-2 text-foreground">
                          ข้อมูลหนังสือ
                        </div>
                        <div className="text-muted-foreground">
                          ชื่อหนังสือ :{" "}
                          <span className="text-foreground font-medium">
                            {book?.title}
                          </span>
                        </div>
                        <div className="text-muted-foreground flex items-center gap-2">
                          <span>รหัสเล่ม :</span>
                          {selectedCopy ? (
                            <Badge variant="secondary" className="font-mono text-xs">
                              {selectedCopy.copyCode}
                            </Badge>
                          ) : (
                            <span>-</span>
                          )}
                        </div>
                        <div className="text-muted-foreground">
                          คงเหลือ :{" "}
                          <span className="text-foreground font-medium">
                            {book?.remaining || 0} เล่ม
                          </span>
                        </div>
                        <div className="text-muted-foreground">จำนวนที่ยืม : 1 เล่ม</div>
                        <div className="text-muted-foreground">
                          ราคาหนังสือ : {book?.price || 0} บาท
                        </div>
                        <div className="text-muted-foreground">
                          ค่าสูญหาย : {book?.price || 0} บาท
                        </div>
                        <div className="text-muted-foreground">
                          ราคาค่าปรับ : {fineAmount} บาท / วัน
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border bg-muted/15 p-4 flex flex-col justify-between text-sm space-y-4">
                      <div className="space-y-1.5">
                        <div className="text-base font-semibold mb-2 text-foreground">
                          ผู้อนุมัติ
                        </div>
                        <div className="text-muted-foreground">
                          ผู้ดูแล :{" "}
                          <span className="text-foreground font-medium">
                            {adminName || "ไม่ระบุ"}
                          </span>
                        </div>
                      </div>

                      <div className="border-t pt-3 space-y-1.5">
                        <div className="text-base font-semibold mb-2 text-foreground">
                          กำหนดการยืม
                        </div>
                        {date?.from ? (
                          date.to ? (
                            <>
                              <div className="text-muted-foreground">
                                วันที่ :{" "}
                                <span className="text-foreground">
                                  {format(date.from, "dd LLLL yyyy HH:mm", {
                                    locale: th,
                                  })}
                                </span>
                              </div>
                              <div className="text-muted-foreground">
                                ถึง :{" "}
                                <span className="text-foreground">
                                  {format(date.to, "dd LLLL yyyy HH:mm", {
                                    locale: th,
                                  })}
                                </span>
                              </div>
                            </>
                          ) : (
                            <div className="text-foreground">
                              {format(date.from, "dd LLLL yyyy HH:mm", {
                                locale: th,
                              })}
                            </div>
                          )
                        ) : null}
                        <div className="pt-1 font-medium text-primary">
                          เป็นจำนวน : {numberOfDays} วัน
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border bg-muted/15 p-4 flex flex-col items-center">
                      <div className={cn("grid gap-2 w-full justify-center")}>
                        <Button
                          id="date"
                          type="button"
                          variant={"outline"}
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !date && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {date?.from ? (
                            date.to ? (
                              <>
                                {format(date.from, "dd LLLL yyyy", {
                                  locale: th,
                                })}{" "}
                                -{" "}
                                {format(date.to, "dd LLLL yyyy", {
                                  locale: th,
                                })}
                              </>
                            ) : (
                              format(date.from, "dd LLLL yyyy", { locale: th })
                            )
                          ) : (
                            <span>เลือกวันที่</span>
                          )}
                        </Button>
                        <div className="w-auto p-0">
                          <Calendar
                            initialFocus
                            mode="range"
                            selected={date}
                            onSelect={(range) => {
                              if (range?.from && range?.to) {
                                const now = new Date();

                                const fromWithTime = new Date(range.from);
                                fromWithTime.setHours(
                                  now.getHours(),
                                  now.getMinutes(),
                                  now.getSeconds()
                                );

                                const toWithTime = new Date(range.to);
                                toWithTime.setHours(
                                  now.getHours(),
                                  now.getMinutes(),
                                  now.getSeconds()
                                );

                                setDate({ from: fromWithTime, to: toWithTime });
                              } else {
                                setDate(range);
                              }
                            }}
                            numberOfMonths={1}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div className="w-full flex justify-end pt-2 border-t relative">
                <Button onClick={() => onSubmit()} disabled={availableCopies.length === 0}>
                  ยืนยันการยืม
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
