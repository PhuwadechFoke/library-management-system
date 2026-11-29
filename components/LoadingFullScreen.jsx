"use client";

import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import BatteryLoader from "@/components/BatteryLoader";

export default function LoadingFullScreen({ children }) {
  const isLoading = useSelector(
    (store) =>
      store.loadingFull.loading || store.loadingFull.skeletonLoadingCount > 0
  );
  const [showLoader, setShowLoader] = useState(false);

  useEffect(() => {
    const timer = setTimeout(
      () => setShowLoader(isLoading),
      isLoading ? 200 : 300
    );

    return () => clearTimeout(timer);
  }, [isLoading]);

  return (
    <div className="relative min-h-screen">
      {children}
      {showLoader && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/75 backdrop-blur-sm">
          <BatteryLoader />
        </div>
      )}
    </div>
  );
}
