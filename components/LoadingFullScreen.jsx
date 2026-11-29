"use client";

import React from "react";
import { useSelector } from "react-redux";
import BatteryLoader from "@/components/BatteryLoader";

export default function LoadingFullScreen({ children }) {
  const loadingFull = useSelector(
    (store) =>
      store.loadingFull.loading || store.loadingFull.skeletonLoadingCount > 0
  );

  return (
    <>
      {loadingFull ? (
        <div className="relative h-full w-full overflow-hidden overscroll-none no-scrollbar">
          {children}
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/75 backdrop-blur-sm">
            <BatteryLoader />
          </div>
        </div>
      ) : (
        <div>{children}</div>
      )}
    </>
  );
}
