"use client";

import { useEffect, useRef } from "react";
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
  const tracked = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      tracked.current = true;
      dispatch(startSkeletonLoading());
    }, 160);

    return () => {
      clearTimeout(timer);
      if (tracked.current) {
        tracked.current = false;
        dispatch(stopSkeletonLoading());
      }
    };
  }, [dispatch]);

  return (
    <div
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  );
}

export { Skeleton }
