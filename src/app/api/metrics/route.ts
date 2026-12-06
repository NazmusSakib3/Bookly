import { NextResponse } from "next/server";
import { getMetricsSnapshot } from "@/lib/observability/metrics";

export const dynamic = "force-dynamic";

/**
 * Process-local agent metrics (tool calls, latency, escalate / autonomous rate).
 * Useful for README demos and ops dashboards. Resets on server restart.
 */
export async function GET() {
  return NextResponse.json({
    ok: true,
    ...getMetricsSnapshot(),
  });
}
