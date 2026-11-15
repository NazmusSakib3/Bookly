"use client";

import { FormEvent, useEffect, useMemo, useRef, useState, useTransition } from "react";

type ChatMessage = {
  id: string;
  role: "USER" | "ASSISTANT" | "STAFF" | "SYSTEM";
  content: string;
};

function getOrCreateExternalId(): string {
  const key = "bookly_webchat_id";
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const id = `web_${crypto.randomUUID()}`;
  window.localStorage.setItem(key, id);
  return id;
}

export function ChatClient({ businessName }: { businessName: string }) {
  const [externalId, setExternalId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<string>("BOT");
  const [input, setInput] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = getOrCreateExternalId();
    setExternalId(id);
    fetch(`/api/chat?externalId=${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then((data) => {
        setMessages(data.messages ?? []);
        setStatus(data.status ?? "BOT");
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending]);

  const statusLabel = useMemo(() => {
    if (status === "HUMAN") return "Human agent";
    if (status === "CLOSED") return "Closed";
    return "Bookly bot";
  }, [status]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || !externalId || pending) return;

    setInput("");
    setError(null);
    const optimisticId = `local_${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: optimisticId, role: "USER", content: text },
    ]);

    startTransition(async () => {
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            externalId,
            message: text,
            customerName: name || undefined,
            customerPhone: phone || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Request failed");
        }
        setStatus(data.status);
        setMessages((prev) => [
          ...prev,
          {
            id: `asst_${Date.now()}`,
            role: "ASSISTANT",
            content: data.reply,
          },
        ]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      }
    });
  }

  return (
    <div className="mx-auto flex h-[min(720px,calc(100vh-6rem))] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#1f2a24] bg-[#0b1410] shadow-2xl shadow-black/40">
      <header className="flex items-center gap-3 border-b border-white/5 bg-[#075e54] px-4 py-3 text-white">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-sm font-semibold">
          NC
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold tracking-tight">{businessName}</p>
          <p className="text-xs text-white/80">{statusLabel} · online</p>
        </div>
      </header>

      <div className="flex gap-2 border-b border-white/5 bg-[#0f1c17] px-3 py-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className="w-1/2 rounded-lg border border-white/10 bg-black/20 px-2 py-1.5 text-xs text-white outline-none placeholder:text-white/40"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone"
          className="w-1/2 rounded-lg border border-white/10 bg-black/20 px-2 py-1.5 text-xs text-white outline-none placeholder:text-white/40"
        />
      </div>

      <div className="chat-wallpaper flex-1 space-y-2 overflow-y-auto px-3 py-4">
        {messages.length === 0 && (
          <div className="mx-auto max-w-[85%] rounded-lg bg-[#202c26] px-3 py-2 text-center text-xs text-white/70">
            Say hi to book a haircut, check prices, or ask for a human.
          </div>
        )}
        {messages.map((m) => {
          const mine = m.role === "USER";
          const system = m.role === "SYSTEM";
          if (system) {
            return (
              <div
                key={m.id}
                className="mx-auto max-w-[90%] rounded-md bg-black/30 px-2 py-1 text-center text-[11px] text-white/60"
              >
                {m.content}
              </div>
            );
          }
          return (
            <div
              key={m.id}
              className={`flex ${mine ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm leading-relaxed shadow ${
                  mine
                    ? "rounded-br-sm bg-[#005c4b] text-white"
                    : "rounded-bl-sm bg-[#202c26] text-white/95"
                }`}
              >
                {!mine && m.role === "STAFF" && (
                  <p className="mb-1 text-[10px] uppercase tracking-wide text-emerald-300/80">
                    Staff
                  </p>
                )}
                {m.content}
              </div>
            </div>
          );
        })}
        {pending && (
          <div className="flex justify-start">
            <div className="rounded-lg rounded-bl-sm bg-[#202c26] px-3 py-2 text-sm text-white/60">
              typing…
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <p className="bg-red-950/50 px-3 py-1 text-xs text-red-300">{error}</p>
      )}

      <form
        onSubmit={onSubmit}
        className="flex items-end gap-2 border-t border-white/5 bg-[#0f1c17] p-3"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={1}
          placeholder="Type a message"
          className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-white/10 bg-[#1a2721] px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/40"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <button
          type="submit"
          disabled={pending || !input.trim()}
          className="rounded-xl bg-[#00a884] px-4 py-2.5 text-sm font-semibold text-[#04140f] disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </div>
  );
}
