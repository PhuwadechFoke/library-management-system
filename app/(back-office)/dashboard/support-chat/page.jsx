"use client";

import { useCallback, useEffect, useState } from "react";
import { Headset, MessageCircle, Send } from "lucide-react";
import { supportChatQuickReplies, supportChatReplyCategories } from "@/lib/supportChatQuickReplies";

const API = "/api/support-chat/conversations";

export default function SupportChatPage() {
  const [items, setItems] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [queueCount, setQueueCount] = useState(0);
  const [assignedCount, setAssignedCount] = useState(0);
  const [replyCategory, setReplyCategory] = useState("all");

  const refreshQueue = useCallback(async () => {
    const response = await fetch(API, { cache: "no-store" });
    if (!response.ok) throw new Error("โหลดรายการแชตไม่สำเร็จ");
    const data = await response.json();
    setQueueCount(data.queuedCount || 0);
    setAssignedCount(data.assignedCount || 0);
    setItems((current) => {
      const pageIds = new Set((data.conversations || []).map((item) => item.id));
      const laterPages = current.filter((item) => !pageIds.has(item.id));
      return [...(data.conversations || []), ...laterPages];
    });
    setNextCursor((current) => current || data.nextCursor || null);
    return data.conversations || [];
  }, []);

  async function loadMore() {
    if (!nextCursor) return;
    try {
      const response = await fetch(`${API}?cursor=${encodeURIComponent(nextCursor)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "โหลดคิวเพิ่มไม่สำเร็จ");
      setItems((current) => [...current, ...(data.conversations || []).filter((item) => !current.some((existing) => existing.id === item.id))]);
      setNextCursor(data.nextCursor || null);
    } catch (e) { setError(e.message); }
  }

  const refreshMessages = useCallback(async (id) => {
    if (!id) return;
    const response = await fetch(`${API}/${id}/messages`, { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    setMessages(data.messages || []);
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...data.conversation } : item));
  }, []);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        await refreshQueue();
        if (!active) return;
        if (selectedId) await refreshMessages(selectedId);
      } catch (e) { if (active) setError(e.message); }
    };
    poll();
    const timer = setInterval(() => { if (document.visibilityState === "visible") poll(); }, 10_000);
    return () => { active = false; clearInterval(timer); };
  }, [refreshQueue, refreshMessages, selectedId]);

  async function claim(id) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${API}/${id}/claim`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "รับเรื่องไม่สำเร็จ");
      setSelectedId(id);
      await refreshQueue();
      await refreshMessages(id);
    } catch (e) { setError(e.message); await refreshQueue(); }
    finally { setBusy(false); }
  }

  async function send(event) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !selectedId || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${API}/${selectedId}/messages`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ส่งข้อความไม่สำเร็จ");
      setMessages((current) => [...current, data.message]);
      setDraft("");
      await refreshQueue();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function resolveChat() {
    if (!selectedId || busy) return;
    setBusy(true);
    try {
      const response = await fetch(`${API}/${selectedId}`, { method: "PATCH" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ปิดแชตไม่สำเร็จ");
      setSelectedId(null);
      setMessages([]);
      setItems((current) => current.filter((item) => item.id !== selectedId));
      await refreshQueue();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  const selected = items.find((item) => item.id === selectedId);
  const queued = items.filter((item) => item.status === "QUEUED");
  const mine = items.filter((item) => item.status === "ASSIGNED");

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary"><Headset aria-hidden="true" /></span>
          <div><h1 className="text-xl font-bold sm:text-2xl">แชตกับสมาชิก</h1><p className="text-sm text-muted-foreground">รับเรื่องตามคิวและดูแชตที่คุณรับผิดชอบ</p></div>
        </div>
        <div className="flex gap-2 text-sm">
          <span className="rounded-full bg-amber-100 px-3 py-1.5 font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">รอรับ {queueCount}</span>
          <span className="rounded-full bg-emerald-100 px-3 py-1.5 font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">ของฉัน {assignedCount}</span>
        </div>
      </header>

      {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      <div className="grid min-h-[65vh] gap-4 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.5fr)]">
        <section aria-label="คิวแชต" className="space-y-4">
          <div className="rounded-2xl border bg-card p-3 sm:p-4">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><MessageCircle className="h-4 w-4" />คิวรอรับ ({queueCount})</h2>
            <div className="max-h-[40vh] space-y-2 overflow-y-auto">
              {queued.length === 0 && <p className="py-5 text-center text-sm text-muted-foreground">ไม่มีแชตรอรับ</p>}
              {queued.map((item) => (
                <article key={item.id} className="rounded-xl border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><p className="truncate font-medium">{item.user?.userProfile?.fullName || item.user?.username || "สมาชิก"}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.messages?.[0]?.body || item.subject}</p>
                      <time className="mt-2 block text-[11px] text-muted-foreground" dateTime={item.createdAt}>รอตั้งแต่ {new Date(item.createdAt).toLocaleString("th-TH")}</time>
                    </div>
                    <button type="button" disabled={busy} onClick={() => claim(item.id)} className="min-h-10 shrink-0 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50">รับแชต</button>
                  </div>
                </article>
              ))}
            </div>
            {nextCursor && <button type="button" onClick={loadMore} className="mt-3 min-h-10 w-full rounded-lg border text-sm hover:bg-muted">โหลดคิวเพิ่มเติม</button>}
          </div>

          <div className="rounded-2xl border bg-card p-3 sm:p-4">
            <h2 className="mb-3 font-semibold">แชตที่รับผิดชอบ ({assignedCount})</h2>
            <div className="max-h-[28vh] space-y-2 overflow-y-auto">
              {mine.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">ยังไม่มีแชตที่รับผิดชอบ</p>}
              {mine.map((item) => (
                <button type="button" key={item.id} onClick={() => { setSelectedId(item.id); refreshMessages(item.id); }} aria-pressed={selectedId === item.id} className={`block min-h-14 w-full rounded-xl border p-3 text-left ${selectedId === item.id ? "border-primary bg-primary/5" : "hover:bg-muted/60"}`}>
                  <span className="block truncate text-sm font-medium">{item.user?.userProfile?.fullName || item.user?.username || "สมาชิก"}</span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">{item.messages?.[0]?.body || item.subject}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section aria-label="บทสนทนา" className="flex min-h-[55vh] flex-col overflow-hidden rounded-2xl border bg-card">
          {selected ? (
            <>
              <header className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
                <div><h2 className="font-semibold">{selected.user?.userProfile?.fullName || selected.user?.username || "สมาชิก"}</h2><p className="text-xs text-muted-foreground">{selected.user?.username} · เริ่ม {new Date(selected.createdAt).toLocaleString("th-TH")}</p></div>
                <button type="button" disabled={busy} onClick={resolveChat} className="min-h-10 rounded-lg border px-3 text-sm hover:bg-muted disabled:opacity-50">ปิดการสนทนา</button>
              </header>
              <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite" aria-relevant="additions text">
                {messages.map((message) => {
                  if (message.isSystem) return <div key={message.id} className="flex justify-center"><div className="max-w-[90%] rounded-xl border bg-muted/70 px-3 py-2 text-center text-xs text-muted-foreground">{message.body}</div></div>;
                  const fromStaff = message.author?.role !== "USER";
                  return <div key={message.id} className={`flex ${fromStaff ? "justify-end" : "justify-start"}`}><div className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${fromStaff ? "bg-primary text-primary-foreground" : "bg-muted"}`}><p>{message.body}</p><time className="mt-1 block text-right text-[10px] opacity-70" dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString("th-TH")}</time></div></div>;
                })}
              </div>
              <div className="space-y-2 border-t px-3 pt-3">
                <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-muted-foreground">คำตอบสำเร็จรูป</p><span className="text-[11px] text-muted-foreground">เลือกเพื่อเติมข้อความ</span></div>
                <div className="flex gap-1.5 overflow-x-auto pb-1" aria-label="หมวดคำตอบ">
                  {supportChatReplyCategories.map((category) => <button key={category.id} type="button" aria-pressed={replyCategory === category.id} onClick={() => setReplyCategory(category.id)} className={`shrink-0 rounded-full border px-2.5 py-1 text-xs ${replyCategory === category.id ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"}`}>{category.label}</button>)}
                </div>
                <div className="flex max-h-16 flex-wrap gap-1.5 overflow-y-auto">
                  {supportChatQuickReplies.filter((reply) => replyCategory === "all" || reply.category === replyCategory).map((reply) => <button key={reply.title} type="button" onClick={() => setDraft(reply.body)} className="rounded-lg bg-muted px-2.5 py-1.5 text-left text-xs hover:bg-muted/70">{reply.title}</button>)}
                </div>
              </div>
              <form onSubmit={send} className="flex gap-2 border-t p-3">
                <label className="sr-only" htmlFor="staff-chat-message">พิมพ์ข้อความตอบกลับ</label>
                <textarea id="staff-chat-message" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} rows={2} placeholder="พิมพ์ข้อความตอบกลับ…" className="min-h-11 min-w-0 flex-1 resize-y rounded-xl border bg-background px-3 py-2 text-sm" />
                <button type="submit" disabled={!draft.trim() || busy} aria-label="ส่งข้อความ" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground disabled:opacity-50"><Send className="h-4 w-4" /></button>
              </form>
            </>
          ) : <div className="grid flex-1 place-items-center p-6 text-center text-sm text-muted-foreground">เลือกแชตที่รับผิดชอบ หรือรับเรื่องจากคิวเพื่อเริ่มตอบ</div>}
        </section>
      </div>
      <p className="text-xs text-muted-foreground">ระบบจัดคิวตามเวลาที่มีผู้ติดต่อ และล็อกรับเรื่องให้เจ้าหน้าที่เพียงคนเดียว เพื่อป้องกันตอบซ้ำ</p>
    </div>
  );
}
