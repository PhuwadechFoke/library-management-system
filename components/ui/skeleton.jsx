"use client";

import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { cn } from "@/lib/utils"
import {
  startSkeletonLoading,
  stopSkeletonLoading,
} from "@/redux/slices/loadingFullScreenSlice";

function Skeleton({
  className,
  ...props
}) {
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(startSkeletonLoading());

    return () => {
      dispatch(stopSkeletonLoading());
    };
  }, [dispatch]);

  return (
    <div
      className={cn("rounded-md bg-muted", className)}
      {...props}
    />
  );
}

export { Skeleton }
