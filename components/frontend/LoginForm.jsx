"use client";
import { getSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import Link from "next/link";
import { Label } from "../ui/label";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { isLoading } from "@/redux/slices/loadingFullScreenSlice";
import { useDispatch } from "react-redux";
import { queryClient } from "@/lib/react-query-client";
import BatteryLoader from "@/components/BatteryLoader";
export default function LoginForm() {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch();
  const onSuccess = (destination) => {
    queryClient.invalidateQueries(["userProfile"]);
    router.replace(destination);
    router.refresh();
  };
  async function onSubmit(data) {
    try {
      setLoading(true);
      dispatch(isLoading(true));
      const requestedCallbackUrl = new URLSearchParams(
        window.location.search
      ).get("callbackUrl");
      let destination;
      if (requestedCallbackUrl) {
        try {
          const callbackUrl = new URL(
            requestedCallbackUrl,
            window.location.origin
          );
          if (callbackUrl.origin === window.location.origin) {
            destination = `${callbackUrl.pathname}${callbackUrl.search}${callbackUrl.hash}`;
          }
        } catch (error) {
          console.error("Ignoring invalid login callback URL:", error);
        }
      }
      console.log("Attempting to sign in with credentials");
      const loginData = await signIn("credentials", {
        ...data,
        callbackUrl: destination || window.location.origin,
        redirect: false,
      });
      // console.log("SignIn response:", loginData);
  
      if (loginData?.error) {
        setLoading(false);
        dispatch(isLoading(false));
        toast.error(`เข้าสู่ระบบไม่สำเร็จ: ${loginData.error}`);
      } 

      else if (loginData?.ok) {
        // Sign-in was successful
        reset();
        setLoading(false);
        if (!destination) {
          const session = await getSession();
          destination = session?.user?.needsOnboarding
            ? `/onboarding/${session.user.id}`
            : "/home";
        }
        onSuccess(destination)
        
        dispatch(isLoading(false));
        toast.success("เข้าสู่ระบบสำเร็จ");
      } else {
        setLoading(false);
        dispatch(isLoading(false));
        toast.error("ไม่สามารถเข้าสู่ระบบได้ กรุณาลองอีกครั้ง");
      }
    } catch (error) {
      setLoading(false);
      dispatch(isLoading(false));
      console.error("Network Error:", error);
      toast.error("เกิดข้อผิดพลาดในการเข้าสู่ระบบ");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="auth-form space-y-4">
      <div>
        <Label htmlFor="email" className="block text-sm font-medium leading-6 mb-1">
          Email
        </Label>
        <Input
          {...register("email", { required: true })}
          type="email"
          name="email"
          id="email"
          className="auth-input"
          placeholder="ใส่ email"
        />
        {errors.email && (
          <small className="text-red-600 text-sm ">
            จำเป็นต้องกรอกข้อมูล
          </small>
        )}
      </div>
      <div>
        <Label htmlFor="password" className="block text-sm font-medium leading-6 mb-1">
          รหัสผ่าน
        </Label>
        <Input
          {...register("password", { required: true })}
          type="password"
          name="password"
          id="password"
          placeholder="••••••••"
          className="auth-input"
        />
        {errors.password && (
          <small className="text-red-600 text-sm ">
            จำเป็นต้องกรอกข้อมูล
          </small>
        )}
      </div>
      <div className="">
        {loading ? (
          <Button disabled type="button" className="auth-submit mt-2 w-full sm:text-base">
            <BatteryLoader size="sm" label={false} />
            กำลังเข้าสู่ระบบ
          </Button>
        ) : (
          <Button type="submit" className="auth-submit mt-2 w-full sm:text-base">
           เข้าสู่ระบบ
          </Button>
        )}
      </div>
      <div className="mt-2">
        <Link href="/forgot-password" className="auth-link text-sm font-medium">
          ลืมรหัสผ่าน
        </Link>
      </div>

      <div className="flex items-center ">
        <div className="w-full bg-border h-[1px]"></div>
        <span className="mx-2">or</span>
        <div className="w-full bg-border h-[1px]"></div>
      </div>

      <div className="flex gap-2 justify-center sm:justify-between">
        <p className="  text-[0.75rem] font-light text-gray-500 dark:text-gray-400">
        ยังไม่ได้เป็นสมาชิก? {" "}
          <Link href="/register" className="auth-link font-medium text-custom-text">
          สมัครสมาชิก
          </Link>
        </p>
      </div>
    </form>
  );
}
