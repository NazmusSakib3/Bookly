"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BookingCardView,
  type BookingCard,
} from "@/components/chat/BookingCardView";

type ChatMessage = {
  id: string;
  role: "USER" | "ASSISTANT" | "STAFF" | "SYSTEM";
  content: string;
  booking?: BookingCard | null;
  streaming?: boolean;
};

function storageKey(businessSlug: string) {
  return `bookly_webchat_id_${businessSlug}`;
}

function getOrCreateExternalId(businessSlug: string): string {
  const key = storageKey(businessSlug);
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const id = `web_${businessSlug}_${crypto.randomUUID()}`;
  window.localStorage.setItem(key, id);
  return id;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

async function readChatSse(
  response: Response,
  handlers: {
    onMeta?: (data: {
      conversationId: string;
      agentMode: string;
      status: string;
    }) => void;
    onToken?: (text: string) => void;
    onDone?: (data: {
      conversationId: string;
      status: string;
      reply: string;
      agentMode: string;
      booking: BookingCard | null;
    }) => void;
    onError?: (error: string) => void;
  },
) {
  if (!response.body) {
    throw new Error("No response stream");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";

    for (const chunk of chunks) {
      const line = chunk
        .split("\n")
        .map((l) => l.trim())
        .find((l) => l.startsWith("data:"));
      if (!line) continue;
      const raw = line.slice(5).trim();
      if (!raw) continue;

      const event = JSON.parse(raw) as {
        type: string;
        text?: string;
        error?: string;
        conversationId?: string;
        agentMode?: string;
        status?: string;
        reply?: string;
        booking?: BookingCard | null;
      };

      if (event.type === "meta" && event.conversationId) {
        handlers.onMeta?.({
          conversationId: event.conversationId,
          agentMode: event.agentMode ?? "demo",
          status: event.status ?? "BOT",
        });
      } else if (event.type === "token" && event.text) {
        handlers.onToken?.(event.text);
      } else if (event.type === "done" && event.conversationId) {
        handlers.onDone?.({
          conversationId: event.conversationId,
          status: event.status ?? "BOT",
          reply: event.reply ?? "",
          agentMode: event.agentMode ?? "demo",
          booking: event.booking ?? null,
        });
      } else if (event.type === "error") {
        handlers.onError?.(event.error || "Request failed");
      }
    }
  }
}

export function ChatClient({
  businessName,
  businessSlug,
  hint,
}: {
  businessName: string;
  businessSlug: string;
  hint?: string;
}) {
  const [externalId, setExternalId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<string>("BOT");
  const [agentMode, setAgentMode] = useState<"openai" | "demo">("demo");
  const [input, setInput] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const knownIdsRef = useRef<Set<string>>(new Set());

  const syncHistory = useCallback(
    async (id: string) => {
      const res = await fetch(
        `/api/chat?externalId=${encodeURIComponent(id)}&businessSlug=${encodeURIComponent(businessSlug)}`,
      );
      if (!res.ok) return;
      const chat = await res.json();
      const nextMessages: ChatMessage[] = (chat.messages ?? []).map(
        (m: ChatMessage) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          booking: m.booking ?? null,
        }),
      );
      knownIdsRef.current = new Set(nextMessages.map((m) => m.id));
      setMessages(nextMessages);
      setStatus(chat.status ?? "BOT");
      if (chat.agentMode === "openai" || chat.agentMode === "demo") {
        setAgentMode(chat.agentMode);
      }
    },
    [businessSlug],
  );

  useEffect(() => {
    const id = getOrCreateExternalId(businessSlug);
    setExternalId(id);
    setMessages([]);
    Promise.all([
      syncHistory(id),
      fetch("/api/agent-status").then((r) => r.json()),
    ])
      .then(([, agent]) => {
        if (agent?.mode === "openai") setAgentMode("openai");
      })
      .catch(() => undefined);
  }, [businessSlug, syncHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending]);

  useEffect(() => {
    if (!externalId || status !== "HUMAN" || pending) return;

    const tick = async () => {
      try {
        const res = await fetch(
          `/api/chat?externalId=${encodeURIComponent(externalId)}&businessSlug=${encodeURIComponent(businessSlug)}`,
        );
        if (!res.ok) return;
        const chat = await res.json();
        setStatus(chat.status ?? "HUMAN");
        const incoming: ChatMessage[] = chat.messages ?? [];
        const fresh = incoming.filter((m) => !knownIdsRef.current.has(m.id));
        if (fresh.length === 0) return;
        for (const m of fresh) knownIdsRef.current.add(m.id);
        setMessages((prev) => {
          const byId = new Map(prev.map((m) => [m.id, m]));
          for (const m of incoming) {
            byId.set(m.id, {
              id: m.id,
              role: m.role,
              content: m.content,
              booking: m.booking ?? null,
            });
          }
          return Array.from(byId.values());
        });
      } catch {
        // ignore transient poll errors
      }
    };

    const timer = window.setInterval(tick, 3000);
    return () => window.clearInterval(timer);
  }, [externalId, status, pending, businessSlug]);

  const statusLabel = useMemo(() => {
    if (status === "HUMAN") return "Human agent";
    if (status === "CLOSED") return "Closed";
    return agentMode === "openai" ? "AI agent" : "Demo bot";
  }, [status, agentMode]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || !externalId || pending) return;

    setInput("");
    setError(null);
    setPending(true);

    const optimisticId = `local_${Date.now()}`;
    const assistantId = `asst_${Date.now()}`;
    knownIdsRef.current.add(optimisticId);
    knownIdsRef.current.add(assistantId);

    setMessages((prev) => [
      ...prev,
      { id: optimisticId, role: "USER", content: text },
      {
        id: assistantId,
        role: "ASSISTANT",
        content: "",
        streaming: true,
      },
    ]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          externalId,
          message: text,
          customerName: name || undefined,
          customerPhone: phone || undefined,
          businessSlug,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Request failed");
      }

      await readChatSse(res, {
        onMeta: (meta) => {
          setStatus(meta.status);
          if (meta.agentMode === "openai" || meta.agentMode === "demo") {
            setAgentMode(meta.agentMode);
          }
        },
        onToken: (token) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: m.content + token, streaming: true }
                : m,
            ),
          );
        },
        onDone: (done) => {
          setStatus(done.status);
          if (done.agentMode === "openai" || done.agentMode === "demo") {
            setAgentMode(done.agentMode);
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: done.reply || m.content,
                    booking: done.booking,
                    streaming: false,
                  }
                : m,
            ),
          );
        },
        onError: (message) => {
          throw new Error(message);
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setMessages((prev) =>
        prev.filter((m) => m.id !== assistantId || m.content.length > 0),
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="animate-soft-in flex h-full min-h-0 w-full flex-col overflow-hidden border-[var(--card-border)] bg-[var(--chat-shell)] shadow-2xl shadow-black/20 sm:rounded-2xl sm:border">
      <header
        className="flex items-center gap-3 px-4 py-3 text-white"
        style={{ background: "var(--chat-header)" }}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-sm font-semibold">
          {initials(businessName) || "BK"}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold tracking-tight">{businessName}</p>
          <p className="text-xs text-white/80">{statusLabel} · online</p>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
            agentMode === "openai"
              ? "bg-emerald-300/20 text-emerald-100"
              : "bg-amber-300/20 text-amber-100"
          }`}
          title={
            agentMode === "openai"
              ? "Using tool-calling AI agent"
              : "Set OPENROUTER_API_KEY or OPENAI_API_KEY for full AI agent"
          }
        >
          {agentMode === "openai" ? "AI" : "Demo"}
        </span>
      </header>

      <div className="flex gap-2 border-b border-black/5 bg-[var(--surface)] px-3 py-2 dark:border-white/5">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className="w-1/2 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2 py-2 text-xs outline-none placeholder:text-[var(--muted)]"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone"
          className="w-1/2 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2 py-2 text-xs outline-none placeholder:text-[var(--muted)]"
        />
      </div>

      <div className="chat-wallpaper flex-1 space-y-2 overflow-y-auto px-3 py-4">
        {messages.length === 0 && (
          <div className="mx-auto max-w-[85%] rounded-lg bg-[var(--chat-theirs)] px-3 py-2 text-center text-xs text-[var(--muted)]">
            {hint ||
              "Say hi to book a service, check prices, or ask for a human."}
            {agentMode === "demo" && (
              <span className="mt-1 block text-amber-700 dark:text-amber-200/80">
                Demo mode — add an API key for natural language AI.
              </span>
            )}
          </div>
        )}
        {messages.map((m) => {
          const mine = m.role === "USER";
          const system = m.role === "SYSTEM";
          if (system) {
            return (
              <div
                key={m.id}
                className="mx-auto max-w-[90%] rounded-md bg-black/10 px-2 py-1 text-center text-[11px] text-[var(--muted)] dark:bg-black/30"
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
              <div className="max-w-[82%] space-y-2 sm:max-w-[80%]">
                {(m.content || m.streaming) && (
                  <div
                    className={`whitespace-pre-wrap rounded-lg px-3 py-2 text-sm leading-relaxed shadow-sm ${
                      mine
                        ? "rounded-br-sm text-white"
                        : "rounded-bl-sm text-[var(--foreground)]"
                    }`}
                    style={{
                      background: mine
                        ? "var(--chat-mine)"
                        : "var(--chat-theirs)",
                    }}
                  >
                    {!mine && m.role === "STAFF" && (
                      <p className="mb-1 text-[10px] uppercase tracking-wide text-emerald-700 dark:text-emerald-300/80">
                        Staff
                      </p>
                    )}
                    {m.content}
                    {m.streaming && (
                      <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-current/70 align-middle" />
                    )}
                  </div>
                )}
                {m.booking && <BookingCardView booking={m.booking} />}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {error && (
        <p className="bg-red-50 px-3 py-1 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      <form
        onSubmit={onSubmit}
        className="safe-pb flex items-end gap-2 border-t border-[var(--card-border)] bg-[var(--surface)] p-3"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={1}
          placeholder="Type a message"
          className="max-h-28 min-h-[44px] flex-1 resize-none rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 py-2.5 text-sm outline-none placeholder:text-[var(--muted)]"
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
          className="min-h-[44px] rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </div>
  );
}
