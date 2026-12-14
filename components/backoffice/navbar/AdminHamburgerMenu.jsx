"use client";
import React from "react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { BookText } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminSidebarLinks } from "@/lib/adminSidebarLinks";
import SwitchTheme from "@/components/SwitchTheme";
import LanguageSwitcher from "@/components/frontend/LanguageSwitcher";
import { useLanguage } from "@/context/LanguageContext";
import { useSession } from "next-auth/react";
import { nameWebsite } from "@/lib/nameWebsite";
import { useQuery } from "@tanstack/react-query";
import { getData } from "@/lib/getData";
import PendingReceiptDot from "@/components/backoffice/PendingReceiptDot";
import SupportChatQueueBadge, { useSupportChatQueueCount } from "@/components/backoffice/SupportChatQueueBadge";

export default function AdminHamburgerMenu() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const { data: session } = useSession();
  const visibleLinks = adminSidebarLinks.filter(
    (item) => session?.user?.role === "ADMIN" || !item.adminOnly
  );
  const { data: pendingReceiptData } = useQuery({
    queryKey: ["pending-book-receipt-count"],
    queryFn: () => getData("admin/receipts/pending-count"),
  });
  const pendingReceiptCount = pendingReceiptData?.count || 0;
  const supportChatCounts = useSupportChatQueueCount();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Open admin navigation menu"
          className="group relative inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-red-900/15 bg-white/75 text-red-900 shadow-sm shadow-red-950/5 backdrop-blur transition-all duration-200 hover:-translate-y-0.5 hover:border-red-800/30 hover:bg-red-50 hover:shadow-md hover:shadow-red-950/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700/50 focus-visible:ring-offset-2 active:translate-y-0 dark:border-white/10 dark:bg-zinc-900/75 dark:text-red-200 dark:hover:bg-red-950/50"
        >
          <span className="absolute inset-0 origin-left scale-x-0 bg-gradient-to-r from-red-700/10 to-amber-500/10 transition-transform duration-300 group-hover:scale-x-100" />
          <Menu className="relative h-5 w-5 transition-transform duration-200 group-hover:scale-110" strokeWidth={2.2} />
        </button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="rounded-r-3xl border-border/70 bg-background/95 p-5 shadow-2xl backdrop-blur-xl sm:p-6"
      >
        <SheetHeader className={" relative"}>
          <SwitchTheme
            customClass="block sm:hidden absolute -top-3 -left-3"
            inSheet={true}
          />
          <SheetTitle className="flex items-center justify-center border-b border-border/70 pb-3 text-base">
            <BookText className="mr-1 w-5 shrink-0" /> {nameWebsite}
          </SheetTitle>
        </SheetHeader>
        <div className="relative mt-4 flex flex-col">
          <div className="w-full">
            {visibleLinks.map((item, i) => {
              const Icon = item.icon;
              return (
                <SheetClose asChild key={i}>
                  <Link href={item.href} className="block w-full">
                    <div
                      className={
                        item.href === pathname
                          ? "mb-1 flex min-h-11 w-full items-center rounded-lg border-l-4 border-zinc-600 bg-muted/60 pl-2.5 font-bold text-zinc-700 dark:text-zinc-400"
                          : "mb-1 flex min-h-11 w-full items-center rounded-lg px-3"
                      }
                    >
                      <Icon className="mr-2 w-4" />
                      <span>{t(item.title)}</span>
                      {item.href === "/dashboard/receipts" && (
                        <PendingReceiptDot count={pendingReceiptCount} />
                      )}
                      {item.href === "/dashboard/support-chat" && (
                        <SupportChatQueueBadge counts={supportChatCounts} />
                      )}
                    </div>
                  </Link>
                </SheetClose>
              );
            })}
          </div>
        </div>
        <div className="mt-3 pt-3 border-t flex justify-center">
          <LanguageSwitcher />
        </div>
      </SheetContent>
    </Sheet>
  );
}
