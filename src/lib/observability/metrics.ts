export type MetricEventType =
  | "tool_call"
  | "agent_turn"
  | "escalate"
  | "booking_created"
  | "booking_conflict"
  | "channel_send";

export type MetricEvent = {
  type: MetricEventType;
  at: string;
  tool?: string;
  ok?: boolean;
  latencyMs?: number;
  channel?: string;
  detail?: string;
};

type Counters = {
  toolCalls: number;
  toolErrors: number;
  agentTurns: number;
  escalations: number;
  bookingsCreated: number;
  bookingConflicts: number;
  channelSends: number;
  toolLatencyMs: number[];
  turnLatencyMs: number[];
};

const MAX_EVENTS = 500;
const events: MetricEvent[] = [];
const counters: Counters = {
  toolCalls: 0,
  toolErrors: 0,
  agentTurns: 0,
  escalations: 0,
  bookingsCreated: 0,
  bookingConflicts: 0,
  channelSends: 0,
  toolLatencyMs: [],
  turnLatencyMs: [],
};

function pushLatency(list: number[], value: number) {
  list.push(value);
  if (list.length > 200) list.shift();
}

function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[idx] ?? null;
}

export function logStructured(
  level: "info" | "warn" | "error",
  payload: Record<string, unknown>,
) {
  const line = JSON.stringify({
    level,
    service: "bookly",
    ts: new Date().toISOString(),
    ...payload,
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export function recordMetric(event: Omit<MetricEvent, "at">) {
  const full: MetricEvent = { ...event, at: new Date().toISOString() };
  events.push(full);
  if (events.length > MAX_EVENTS) events.shift();

  switch (event.type) {
    case "tool_call":
      counters.toolCalls += 1;
      if (event.ok === false) counters.toolErrors += 1;
      if (typeof event.latencyMs === "number") {
        pushLatency(counters.toolLatencyMs, event.latencyMs);
      }
      break;
    case "agent_turn":
      counters.agentTurns += 1;
      if (typeof event.latencyMs === "number") {
        pushLatency(counters.turnLatencyMs, event.latencyMs);
      }
      break;
    case "escalate":
      counters.escalations += 1;
      break;
    case "booking_created":
      counters.bookingsCreated += 1;
      break;
    case "booking_conflict":
      counters.bookingConflicts += 1;
      break;
    case "channel_send":
      counters.channelSends += 1;
      break;
    default: {
      const _exhaustive: never = event.type;
      void _exhaustive;
      break;
    }
  }

  logStructured("info", {
    event: event.type,
    tool: event.tool,
    ok: event.ok,
    latencyMs: event.latencyMs,
    channel: event.channel,
    detail: event.detail,
  });
}

export function getMetricsSnapshot() {
  const turns = counters.agentTurns;
  const escalateRate =
    turns === 0 ? 0 : Number((counters.escalations / turns).toFixed(4));
  const autonomousRate = Number((1 - escalateRate).toFixed(4));

  return {
    counters: {
      toolCalls: counters.toolCalls,
      toolErrors: counters.toolErrors,
      agentTurns: counters.agentTurns,
      escalations: counters.escalations,
      bookingsCreated: counters.bookingsCreated,
      bookingConflicts: counters.bookingConflicts,
      channelSends: counters.channelSends,
    },
    latency: {
      toolP50Ms: percentile(counters.toolLatencyMs, 50),
      toolP95Ms: percentile(counters.toolLatencyMs, 95),
      turnP50Ms: percentile(counters.turnLatencyMs, 50),
      turnP95Ms: percentile(counters.turnLatencyMs, 95),
    },
    rates: {
      escalateRate,
      autonomousRate,
      autonomousPct: `${(autonomousRate * 100).toFixed(1)}%`,
    },
    recent: events.slice(-40),
  };
}

/** Test helper */
export function resetMetricsForTests() {
  events.length = 0;
  counters.toolCalls = 0;
  counters.toolErrors = 0;
  counters.agentTurns = 0;
  counters.escalations = 0;
  counters.bookingsCreated = 0;
  counters.bookingConflicts = 0;
  counters.channelSends = 0;
  counters.toolLatencyMs.length = 0;
  counters.turnLatencyMs.length = 0;
}
