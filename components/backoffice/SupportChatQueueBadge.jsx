"use client";

import { useQuery } from "@tanstack/react-query";
import { getData } from "@/lib/getData";

export function useSupportChatQueueCount() {
  const { data } = useQuery({
    queryKey: ["support-chat-queue-count"],
    queryFn: () => getData("support-chat/conversations"),
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
    staleTime: 5_000,
  });
  return {
    queued: data?.queuedCount || 0,
    unread: data?.unreadCount || 0,
  };
}

export default function SupportChatQueueBadge({ counts }) {
  const queued = counts?.queued || 0;
  const unread = counts?.unread || 0;
  const count = queued + unread;
  if (!count) return null;
  const label = `${queued} แชตรอรับเรื่อง, ${unread} ข้อความใหม่`;

  return (
    <span
      className="relative ml-auto inline-flex min-w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold leading-5 text-white shadow-sm shadow-red-950/20"
      role="status"
      aria-label={label}
      title={label}
    >
      <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-40" />
      <span className="relative">{count > 99 ? "99+" : count}</span>
    </span>
  );
}
