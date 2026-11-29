"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import Link from "next/link";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Button } from "../ui/button";
import BatteryLoader from "@/components/BatteryLoader";

export default function ForgotPasswordForm() {
  const router = useRouter();
  const [showNotification, setShowNotification] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();
  const [loading, setLoading] = useState(false);

  async function onSubmit(data) {
    console.log(data);
    try {
      setLoading(true);
      const response = await fetch("/api/users/forgot-password", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      const responseData = await response.json();

      if (response.ok) {
        setLoading(false);
        setShowNotification(true);
        reset();
        toast.success("Password reset link sent Successfully");
      }
      if (response.status === 404) {
        toast.error(responseData.message || "Something Went wrong");
        setLoading(false);
      }
      if (response.status === 409) {
        toast.error(responseData.message || "Something Went wrong");
        setLoading(false);
      } else {
        setLoading(false);
      }
    } catch (error) {
      setLoading(false);
      console.error("Network Error:", error);
      toast.error("Its seems something is wrong with your Network");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 ">
      {showNotification && (
        <div className="mt-2 mb-4 text-sm ">
          <span className="text-custom-text dark:text-red-400">กรุณาตรวจสอบอีเมลของคุณ!</span>{" "}
          เราได้ส่งลิงก์รีเซ็ตรหัสผ่านไปให้คุณแล้วคลิกลิงก์เพื่อสร้างรหัสผ่านใหม่
        </div>
      )}
      {!showNotification && (
        <div className="mt-2 mb-4 text-sm text-muted-foreground">
          กรอกอีเมลของคุณ ทางเราจะส่งลิงก์เพื่อเปลี่ยนรหัสผ่านของคุณ
        </div>
      )}
      <div>
        <Label
          htmlFor="email"
          className="block mb-2 text-sm font-medium text-gray-900 dark:text-white"
        >
          Email
        </Label>
        <Input
          {...register("email", { required: true })}
          type="email"
          name="email"
          id="email"
          className=""
          placeholder="Email@company.com"
          required=""
        />
        {errors.email && (
          <small className="text-red-600 text-sm ">
            จำเป็นต้องกรอกข้อมูล
          </small>
        )}
      </div>
      {loading ? (
        <Button disabled className="w-full">
          <BatteryLoader size="sm" label={false} />
          กำลังดำเนินการ
        </Button>
      ) : (
        <Button type="submit" className="w-full">
          ส่งอีเมล รีเซ็ตรหัสผ่าน
        </Button>
      )}

      <div className="flex gap-2 justify-center sm:justify-between">
        <p className="  text-[0.75rem] font-light text-gray-500 dark:text-gray-400">
          คุณจำรหัสผ่านได้แล้วหรือไม่?{" "}
          <Link href="/login" className="font-medium text-custom-text">
            Login
          </Link>
        </p>
      </div>
    </form>
  );
}
