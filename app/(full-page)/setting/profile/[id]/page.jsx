"use client";
import Image from "next/image";
import AOS from "aos";
import "aos/dist/aos.css";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import SubmitButton from "@/components/formInputs/SubmitButton";
import TextInput from "@/components/formInputs/TextInput";
import ImageInput from "@/components/formInputs/ImageInput";
import { Button } from "@/components/ui/button";
import SelectInput from "@/components/formInputs/SelectInput";
import TextAreaInput from "@/components/formInputs/TextArealInput";
import LibraryCardQR from "@/components/frontend/LibraryCardQR";
import { getData } from "@/lib/getData";
import { useDispatch } from "react-redux";
import { queryClient } from "@/lib/react-query-client";
import { useQuery } from "@tanstack/react-query";
import { isLoading } from "@/redux/slices/loadingFullScreenSlice";
import { branchOptions } from "@/lib/branches";
import LocalizedText from "@/components/frontend/LocalizedText";
import BatteryLoader from "@/components/BatteryLoader";
export default function SettingProfile({ params: { id } }) {
  const dispatch = useDispatch();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    watch,
  } = useForm();
  const [imageUrl, setImageUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const prefix = [
    { id: "นาย", title: "นาย" },
    { id: "นาง", title: "นาง" },
    { id: "นางสาว", title: "นางสาว" },
  ];
  const educationLevel = [
    { id: "ปวช", title: "ปวช" },
    { id: "ปวส", title: "ปวส" },
    { id: "ป.ตรี", title: "ป.ตรี" },
  ];
  const educationYear = [
    { id: "1", title: "1" },
    { id: "2", title: "2" },
    { id: "3", title: "3" },
  ];
  const [availableYears, setAvailableYears] = useState(educationYear);
  const selectedEducationLevel = watch("educationLevel");
  useEffect(() => {
    if (selectedEducationLevel === "ปวช") {
      setAvailableYears(educationYear); // สามารถเลือกปี 1, 2, 3
    } else if (selectedEducationLevel === "ปวส") {
      setAvailableYears(educationYear.slice(0, 2)); // สามารถเลือกปี 1, 2
    } else if (selectedEducationLevel === "ป.ตรี") {
      setAvailableYears(educationYear.slice(0, 2)); // สามารถเลือกปี 1, 2
    }
  }, [selectedEducationLevel]);

  const {
    data: userProfile,
    error,
  } = useQuery({
    queryKey: ["userProfile"],
    queryFn: () => getData(`users/user-profile/${id}`),
  });

  useEffect(() => {
    dispatch(isLoading(true));
    if (userProfile) {
      setImageUrl(userProfile.profileImage);
      reset(userProfile);
      dispatch(isLoading(false));
    }
  }, [userProfile, reset]);

  useEffect(() => {
    AOS.init();
  }, []);

  const onSuccess = () => {
    queryClient.invalidateQueries(["userProfile"]);
    router.push("/home");
    router.refresh();
  };


  async function onSubmit(data) {
    try {
      setLoading(true);
      dispatch(isLoading(true));
      data.profileImage = imageUrl;
      const response = await fetch(`/api/users/user-profile/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      const responseData = await response.json();
      if (response.ok) {
        setLoading(false);
        dispatch(isLoading(false));
        reset();
        onSuccess()
        toast.success("อัพเดตโปร์ไฟล์สําเร็จ");
      } else {
        setLoading(false);
        dispatch(isLoading(false));
        console.error("Server Error:", responseData.error || responseData);
        toast.error("Oops Something Went wrong");
      }
    } catch (error) {
      setLoading(false);
      dispatch(isLoading(false));
      console.error("Network Error:", error);
      toast.error("Something Went wrong, Please Try Again");
    }
  }
  return (
    <div className="w-full h-[65dvh] sm:h-full mt-0 sm:my-5 px-4 sm:flex sm:justify-center sm:items-center sm:mx-auto">
      <div className="border sm:h-full shadow-xl overflow-hidden rounded-lg bg-card">
        <div className="flex flex-col-reverse sm:grid sm:grid-cols-12  ">
          <div className=" sm:col-span-6 overflow-hidden ">
            <div className="flex flex-col justify-center items-center sm:mt-20">
              <ImageInput
                label=""
                className="h-full w-full sm:w-[500px] pb-8 sm:py-8 px-8 sm:pr-0"
                imageUrl={imageUrl}
                setImageUrl={setImageUrl}
                endpoint="userProfileUploader"
              />
              <div className="px-8 w-full sm:w-[500px] pb-8 flex justify-center">
                <LibraryCardQR userProfile={userProfile} />
              </div>
            </div>
          </div>
          <div className=" sm:col-span-6 bg-card overflow-hidden ">
            <div className="w-full md:mt-0 sm:max-w-xl">
              <div className="px-10 py-10 space-y-4 md:space-y-6 sm:p-8">
                <h1 className=" text-lg sm:text-2xl font-bold leading-tight tracking-tight text-center mb-6 sm:mb-6">
                  <LocalizedText value="profile.settingsTitle" />
                </h1>
                <form>
                  <div className="grid gap-2 sm:gap-x-10 sm:gap-y-4">
                    <TextInput
                      label="ชื่อผู้ใช้"
                      name="username"
                      register={register}
                      errors={errors}
                      className="w-full"
                    />
                    <TextInput
                      label="อีเมล"
                      name="emailAddress"
                      register={register}
                      errors={errors}
                      className="w-full"
                    />
                    <div className="flex gap-2">
                      <SelectInput
                        label="คำนำ"
                        name="prefix"
                        register={register}
                        errors={errors}
                        className="w-20"
                        options={prefix}
                      />
                      <TextInput
                        label="ชื่อ นามสกุล"
                        name="fullName"
                        register={register}
                        errors={errors}
                        className="w-full"
                      />
                    </div>
                    <div className="flex gap-2">
                      <div className="flex gap-3 sm:gap-2">
                        <SelectInput
                          label="ระดับ"
                          name="educationLevel"
                          register={register}
                          errors={errors}
                          className="w-16 min-w-7"
                          options={educationLevel}
                        />
                        <SelectInput
                          label="ชั้นปี"
                          name="educationYear"
                          register={register}
                          errors={errors}
                          className="w-9"
                          options={availableYears}
                        />
                      </div>

                      <TextInput
                        label="รหัสนักศึกษา"
                        name="codeNumber"
                        type="number"
                        register={register}
                        errors={errors}
                        className="w-full"
                      />
                    </div>

                    <TextInput
                      label="เบอร์โทรศัพท์"
                      name="phoneNumber"
                      type="number"
                      register={register}
                      errors={errors}
                      className="w-full"
                    />
                    <SelectInput
                      label="สาขาที่เรียน"
                      name="branch"
                      register={register}
                      errors={errors}
                      className="w-full"
                      options={branchOptions}
                    />
                    <TextAreaInput
                      label="รายละเอียด"
                      name="description"
                      type="text"
                      isRequired={false}
                      register={register}
                      errors={errors}
                      className="w-full"
                    />
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
        <div className="flex justify-end mx-4 mb-4">
          {loading ? (
            <Button
              type="button"
              disabled
              className="w-full sm:w-[48%] mt-2   "
            >
              <BatteryLoader size="sm" label={false} />{" "}
              กำลังดำเนินการ
            </Button>
          ) : (
            <div
              onClick={handleSubmit(onSubmit)}
              className="w-full sm:w-[48%] mt-2"
            >
              <SubmitButton
                isLoading={loading}
                buttonTitle="อัพเดตโปรไฟล์"
                LoadingButtonTitle="กําลังอัพเดตโปรไฟล์"
                className="w-full"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
