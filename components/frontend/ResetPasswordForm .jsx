"use client";
import { signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import BatteryLoader from "@/components/BatteryLoader";
export default function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();
  const [loading, setLoading] = useState(false);

  async function onSubmit(data) {
    const token = searchParams.get("token");
    const id = searchParams.get("id");
    data.id = id;
    data.token = token;
    try {
      setLoading(true);
      const response = await fetch("/api/users/update-password", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      if (response.ok) {
        // await signOut();
        setLoading(false);
        router.push("/login");
        toast.success("Password Updated Successfully");
      } else {
        setLoading(false);
        toast.error("Something Went wrong");
      }
    } catch (error) {
      setLoading(false);
      console.error("Network Error:", error);
      toast.error("Its seems something is wrong with your Network");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 " action="#">
      <div>
        <label
          htmlFor="email"
          className="block mb-2 text-sm font-medium text-gray-900 dark:text-white"
        >
          รหัสผ่านใหม่
        </label>
        <Input
          {...register("password", { required: true })}
          type="password"
          name="password"
          id="password"
          className="w-full"
          placeholder="•••••••••"
          required=""
        />
        {errors.password && (
          <small className="text-red-600 text-sm ">
            จำเป็นต้องกรอกข้อมูล
          </small>
        )}
      </div>
      {loading ? (
        <Button
          disabled
          type="button"
          className="w-full"
        >
          <BatteryLoader size="sm" label={false} />
          กำลังดำเนินการ
        </Button>
      ) : (
        <Button
          type="submit"
          className="w-full"
        >
         รีเซ็ตรหัสผ่าน
        </Button>
      )}
    </form>
  );
}
