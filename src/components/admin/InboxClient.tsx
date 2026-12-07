"use client";

import { useCallback, useEffect, useState, useTransition } from "react";

type Message = {
  id: string;
  role: string;
  content: string;
  createdAt: string;
};

type Conversation = {
  id: string;
  status: string;
  customerName: string | null;
  customerPhone: string | null;
  externalId: string;
  messages: Message[];
  handoffs: { id: string; reason: string; status: string }[];
};

export function InboxClient({
  conversations: initialConversations,
  businessSlug,
}: {
  conversations: Conversation[];
  businessSlug: string;
}) {
  const [conversations, setConversations] =
    useState<Conversation[]>(initialConversations);
  const [selectedId, setSelectedId] = useState(
    initialConversations[0]?.id ?? null,
  );
  const [reply, setReply] = useState("");
  const [pending, startTransition] = useTransition();
  const [live, setLive] = useState(true);
  const selected = conversations.find((c) => c.id === selectedId) ?? null;

  const refresh = useCallback(async () => {
    const res = await fetch(
      `/api/admin/inbox?businessSlug=${encodeURIComponent(businessSlug)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return;
    const data = await res.json();
    const next: Conversation[] = data.conversations ?? [];
    setConversations(next);
    setSelectedId((current) => {
      if (current && next.some((c) => c.id === current)) return current;
      return next[0]?.id ?? null;
    });
  }, [businessSlug]);

  useEffect(() => {
    setConversations(initialConversations);
  }, [initialConversations]);

  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => {
      refresh().catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [live, refresh]);

  async function postAction(body: Record<string, unknown>) {
    const res = await fetch("/api/admin/handoff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, businessSlug }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || "Request failed");
    }
    await refresh();
  }

  function sendReply() {
    if (!selected || !reply.trim()) return;
    const text = reply.trim();
    setReply("");
    startTransition(async () => {
      await postAction({
        action: "reply",
        conversationId: selected.id,
        message: text,
      });
    });
  }

  return (
    <div className="grid min-h-[560px] overflow-hidden rounded-xl border border-stone-200 bg-white lg:grid-cols-[280px_1fr]">
      <aside className="border-r border-stone-200">
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3 text-sm font-medium text-stone-500">
          <span>Conversations</span>
          <button
            type="button"
            onClick={() => setLive((v) => !v)}
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              live
                ? "bg-emerald-100 text-emerald-800"
                : "bg-stone-100 text-stone-500"
            }`}
            title="Poll for new handoffs every 4s"
          >
            {live ? "Live" : "Paused"}
          </button>
        </div>
        <ul className="max-h-[520px] overflow-y-auto">
          {conversations.length === 0 && (
            <li className="px-4 py-8 text-sm text-stone-400">
              No handoffs yet. Ask the bot to “talk to a person”.
            </li>
          )}
          {conversations.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`block w-full border-b border-stone-100 px-4 py-3 text-left hover:bg-stone-50 ${
                  selectedId === c.id ? "bg-stone-50" : ""
                }`}
              >
                <p className="truncate text-sm font-medium text-stone-900">
                  {c.customerName || c.externalId.slice(0, 12)}
                </p>
                <p className="truncate text-xs text-stone-500">
                  {c.status} · {c.handoffs[0]?.reason ?? "No open handoff"}
                </p>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="flex flex-col">
        {selected ? (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-4 py-3">
              <div>
                <p className="font-medium">
                  {selected.customerName || "Guest"}{" "}
                  <span className="text-sm font-normal text-stone-500">
                    {selected.customerPhone}
                  </span>
                </p>
                <p className="text-xs text-stone-500">Status: {selected.status}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    startTransition(() =>
                      postAction({
                        action: "resolve",
                        conversationId: selected.id,
                        returnToBot: true,
                      }),
                    )
                  }
                  className="rounded-md border border-stone-300 px-3 py-1.5 text-xs hover:bg-stone-50"
                >
                  Return to bot
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    startTransition(() =>
                      postAction({
                        action: "resolve",
                        conversationId: selected.id,
                        returnToBot: false,
                      }),
                    )
                  }
                  className="rounded-md border border-stone-300 px-3 py-1.5 text-xs hover:bg-stone-50"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto bg-stone-50 px-4 py-4">
              {selected.messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap ${
                    m.role === "USER"
                      ? "ml-auto bg-emerald-700 text-white"
                      : m.role === "SYSTEM"
                        ? "mx-auto bg-stone-200 text-center text-xs text-stone-600"
                        : "bg-white border border-stone-200 text-stone-800"
                  }`}
                >
                  {m.role !== "USER" && m.role !== "SYSTEM" && (
                    <span className="mb-1 block text-[10px] uppercase text-stone-400">
                      {m.role}
                    </span>
                  )}
                  {m.content}
                </div>
              ))}
            </div>

            <div className="flex gap-2 border-t border-stone-200 p-3">
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Reply as staff…"
                className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm outline-none focus:border-stone-500"
                onKeyDown={(e) => {
                  if (e.key === "Enter") sendReply();
                }}
              />
              <button
                type="button"
                disabled={pending || !reply.trim()}
                onClick={sendReply}
                className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
              >
                Send
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-stone-400">
            Select a conversation
          </div>
        )}
      </section>
    </div>
  );
}
