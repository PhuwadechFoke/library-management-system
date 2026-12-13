"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Headset, MessageCircle, Send, X } from "lucide-react";
import Link from "next/link";

const API = "/api/support-chat/conversations";

async function readApiResponse(response, fallback) {
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) {
    throw new Error(data.error || (response.status >= 500
      ? "ระบบแชตยังเชื่อมต่อไม่สำเร็จ กรุณาลองใหม่หรือติดต่อเจ้าหน้าที่"
      : fallback));
  }
  return data;
}

export default function SupportChatWidget() {
  const { data: session, status: authStatus } = useSession();
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [hoursLabel, setHoursLabel] = useState("จันทร์–ศุกร์ 08:30–16:30 น. (เวลาไทย)");
  const bottomRef = useRef(null);

  const refresh = async () => {
    const response = await fetch(API, { cache: "no-store" });
    const data = await readApiResponse(response, "โหลดสถานะแชตไม่สำเร็จ");
    setConversation(data.conversation);
    if (data.hours?.label) setHoursLabel(data.hours.label);
    if (data.conversation) {
      setMessages(data.messages || []);
    } else {
      setMessages([]);
    }
  };

  useEffect(() => {
    if (!open || !session?.user?.id) return;
    let mounted = true;
    const load = async () => {
      try {
        if (mounted) await refresh();
      } catch (e) {
        if (mounted) setError(e.message);
      }
    };
    load();
    const pollVisible = () => { if (document.visibilityState === "visible") load(); };
    const timer = setInterval(pollVisible, 10_000);
    document.addEventListener("visibilitychange", pollVisible);
    return () => { mounted = false; clearInterval(timer); document.removeEventListener("visibilitychange", pollVisible); };
  }, [open, session?.user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open]);

  async function startChat() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(API, { method: "POST" });
      const data = await readApiResponse(response, "เปิดแชตไม่สำเร็จ");
      setConversation(data.conversation);
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !conversation || sending) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch(`${API}/${conversation.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ส่งข้อความไม่สำเร็จ");
      setMessages((current) => [...current, data.message]);
      setDraft("");
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  }

  if (authStatus === "loading" || session?.user?.role === "ADMIN" || session?.user?.role === "LIBRARIAN") return null;

  const statusText = conversation?.status === "ASSIGNED"
    ? `บรรณารักษ์ ${conversation.assignedTo?.username || ""} รับเรื่องแล้ว`
    : "อยู่ในคิว รอเจ้าหน้าที่ตอบ";

  return (
    <div className="fixed bottom-[5.5rem] right-4 z-50 sm:bottom-24 sm:right-6">
      {open && (
        <section aria-label="แชตกับบรรณารักษ์" className="mb-3 flex h-[min(64vh,38rem)] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-[1.6rem] border border-border/80 bg-card shadow-[0_24px_80px_-24px_rgba(40,20,20,0.55)] ring-1 ring-black/5">
          <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-red-900 via-red-800 to-amber-700 px-4 py-4 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/15 shadow-inner">
                <Headset aria-hidden="true" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="font-semibold">คุยกับบรรณารักษ์</h2>
                <p className="truncate text-xs opacity-80">{conversation ? statusText : "สอบถามเรื่องการใช้ห้องสมุด"}</p>
              </div>
            </div>
            <button type="button" className="rounded-lg p-2 hover:bg-primary-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="ปิดหน้าต่างแชต" onClick={() => setOpen(false)}>
              <X className="h-5 w-5" />
            </button>
          </header>

          {!session ? (
            <div className="grid flex-1 place-items-center p-6 text-center">
              <div><p className="mb-4 text-sm text-muted-foreground">กรุณาเข้าสู่ระบบก่อนเริ่มแชตกับบรรณารักษ์</p><Link href="/login" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-medium text-primary-foreground">เข้าสู่ระบบ</Link></div>
            </div>
          ) : !conversation ? (
            <div className="grid flex-1 place-items-center p-6 text-center">
              <div>
                <MessageCircle className="mx-auto mb-3 h-10 w-10 text-primary" aria-hidden="true" />
                <p className="mb-2 text-sm text-muted-foreground">เริ่มแชตเพื่อรับความช่วยเหลือจากเจ้าหน้าที่ ห้องสนทนาจะอยู่ในคิวจนกว่าจะมีผู้รับเรื่อง</p>
                <p className="mb-4 text-xs text-muted-foreground">เวลาทำการ: {hoursLabel}</p>
                <button type="button" onClick={startChat} disabled={loading} className="min-h-11 rounded-xl bg-primary px-5 font-medium text-primary-foreground disabled:opacity-60">
                  {loading ? "กำลังเปิดแชต…" : "เริ่มแชต"}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite" aria-relevant="additions text">
                <p className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">ระบบรับเรื่องแล้ว เจ้าหน้าที่จะตอบกลับในห้องสนทนานี้ โปรดอย่าส่งข้อมูลรหัสผ่าน</p>
                {messages.map((message) => {
                  if (message.isSystem) return <div key={message.id} className="flex justify-center"><div className="max-w-[92%] whitespace-pre-wrap rounded-xl border bg-muted/70 px-3 py-2 text-center text-xs text-muted-foreground">{message.body}<time className="mt-1 block text-[10px] opacity-70" dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}</time></div></div>;
                  const mine = message.authorId === session.user.id;
                  return (
                    <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${mine ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                        {!mine && <p className="mb-1 text-[11px] font-semibold opacity-70">{message.author?.role === "USER" ? message.author?.username : "บรรณารักษ์"}</p>}
                        {message.body}
                        <time className="mt-1 block text-right text-[10px] opacity-70" dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}</time>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
              {error && <p role="alert" className="px-4 pb-2 text-sm text-destructive">{error}</p>}
              {conversation.status === "RESOLVED" ? (
                <div className="border-t p-4 text-center">
                  <p className="mb-3 text-sm text-muted-foreground">ปิดการสนทนาแล้ว</p>
                  <button type="button" onClick={startChat} className="min-h-11 rounded-xl border px-4">เริ่มแชตใหม่</button>
                </div>
              ) : (
                <form onSubmit={sendMessage} className="flex gap-2 border-t p-3">
                  <label className="sr-only" htmlFor="support-chat-message">พิมพ์ข้อความ</label>
                  <textarea id="support-chat-message" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} rows={1} placeholder="พิมพ์ข้อความ…" className="max-h-24 min-h-11 min-w-0 flex-1 resize-y rounded-xl border bg-background px-3 py-2 text-sm" />
                  <button type="submit" disabled={!draft.trim() || sending} aria-label="ส่งข้อความ" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground disabled:opacity-50">
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              )}
            </>
          )}
          {!conversation && error && <p role="alert" className="px-4 pb-3 text-center text-sm text-destructive">{error}</p>}
        </section>
      )}
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={open ? "ปิดแชตกับบรรณารักษ์" : "เปิดแชตกับบรรณารักษ์"} className="group relative ml-auto flex min-h-14 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-4">
        {!open && <span aria-hidden="true" className="invisible absolute right-full top-1/2 mr-3 -translate-y-1/2 translate-x-1 whitespace-nowrap rounded-full border border-red-900/10 bg-card/95 px-3 py-2 text-xs font-semibold text-foreground opacity-0 shadow-lg backdrop-blur transition-[opacity,transform,visibility] duration-200 group-hover:visible group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:visible group-focus-visible:translate-x-0 group-focus-visible:opacity-100 sm:text-sm">คุยกับบรรณารักษ์</span>}
        <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-red-700 via-red-800 to-amber-600 text-white shadow-[0_10px_30px_-8px_rgba(127,29,29,0.8)] ring-4 ring-white/70 transition-transform group-hover:scale-105 dark:ring-zinc-900/80">
          <span className="absolute inset-1 rounded-full border border-white/25" />
          {open ? <X className="relative h-6 w-6" /> : <Headset className="relative h-6 w-6" />}
        </span>
      </button>
    </div>
  );
}
