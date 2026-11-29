"use client";
import { deleteImage } from "@/app/server/deleteImage";
import { queryClient } from "@/lib/react-query-client";
import { isLoading } from "@/redux/slices/loadingFullScreenSlice";
import BatteryLoader from "@/components/BatteryLoader";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import toast from "react-hot-toast";
import { useDispatch } from "react-redux";
import Swal from "sweetalert2";

export default function DeleteBtn({ endpoint, title, refreshQueryKey }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const dispatch = useDispatch();
  const onSuccess = () => {
    if (refreshQueryKey) {
      queryClient.invalidateQueries({ queryKey: [refreshQueryKey] });
    }
    router.refresh();
  };
  async function handleDelete() {
    setLoading(true);
    try {
      const result = await Swal.fire({
        title: "คุณแน่ใจมั้ย??",
        text: "คุณจะไม่สามารถย้อนกลับสิ่งนี้ได้!",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: "ใช่ ยืนยัน!",
        cancelButtonText: "ยกเลิก",
      });

      if (!result.isConfirmed) return;

      dispatch(isLoading(true));
      const response = await fetch(`/api/${endpoint}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `ลบ${title}ไม่สำเร็จ`);
      }

      onSuccess();
      toast.success(data.message || `ลบ${title} สำเร็จ`);
    } catch (error) {
      toast.error(error.message || `ลบ${title}ไม่สำเร็จ`);
    } finally {
      setLoading(false);
      dispatch(isLoading(false));
    }
  }
  return (
    <>
      {loading ? (
        <button
          disabled
          type="button"
          className="mt-4 text-white bg-red-700 hover:bg-red-800 focus:ring-4 focus:outline-none focus:ring-red-300 font-medium rounded-lg text-[0.5rem] px-5 py-2.5 text-center mr-2 dark:bg-red-600 dark:hover:bg-red-700 dark:focus:ring-red-800 inline-flex items-center "
        >
          <BatteryLoader size="sm" label={false} />
          กำลังลบ{title}
        </button>
      ) : (
        <button
          onClick={handleDelete}
          className="font-medium text-red-600 dark:text-red-500 flex items-center "
        >
          <Trash2 className="mr-2 w-4 h-4" />
          <span>ลบ{title}</span>
        </button>
      )}
    </>
  );
}
