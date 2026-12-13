// components/Layout.jsx
import Navbar from "@/components/frontend/navbar/Navbar";
import SupportChatWidget from "@/components/frontend/SupportChatWidget";
import React from "react";

export default function Layout({ children }) {
  return (
    <div className="relative isolate min-h-screen">
      <a className="skip-link" href="#main-content">ข้ามไปยังเนื้อหาหลัก</a>
      <Navbar className="mx-auto max-w-[1600px] border-b border-border/70 px-4 py-3 sm:px-6" />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1600px] px-3 py-4 sm:px-6 sm:py-6">
        <div className="min-w-0">{children}</div>
      </main>
      <SupportChatWidget />
    </div>
  );
}
