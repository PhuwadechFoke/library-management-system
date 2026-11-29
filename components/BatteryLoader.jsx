"use client";

import { useLanguage } from "@/context/LanguageContext";

export default function BatteryLoader({
  size = "md",
  label = true,
  fullScreen = false,
}) {
  const { language } = useLanguage();
  const loadingText =
    typeof label === "string"
      ? label
      : language === "en"
        ? "Loading"
        : "กำลังโหลด";

  const indicator = (
    <span
      className={`battery-loader-content battery-loader-size-${size}`}
      role="status"
      aria-live="polite"
      aria-label={loadingText}
    >
      <div className="battery-loader" aria-hidden="true">
        <span className="battery-loader-cap" />
        <span className="battery-loader-segment battery-loader-segment-one" />
        <span className="battery-loader-segment battery-loader-segment-two" />
        <span className="battery-loader-segment battery-loader-segment-three" />
        <svg
          className="battery-loader-bolt"
          viewBox="0 0 24 24"
          focusable="false"
        >
          <path
            d="M13.2 2.8 5.7 13h5.1l-.8 8.2L18.3 11h-5.2l.1-8.2Z"
            fill="currentColor"
          />
        </svg>
      </div>
      {label && <span className="battery-loader-label">{loadingText}</span>}
    </span>
  );

  if (fullScreen) {
    return (
      <div className="battery-loader-screen">
        <div className="battery-loader-card">{indicator}</div>
      </div>
    );
  }

  if (!label) {
    return indicator;
  }

  return <div className="battery-loader-card">{indicator}</div>;
}
