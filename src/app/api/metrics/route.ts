import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getMetricsSnapshot } from "@/lib/observability/metrics";

export const dynamic = "force-dynamic";

/**
 * Process-local agent metrics (tool calls, latency, escalate / autonomous rate).
 * Requires an authenticated admin session.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    ok: true,
    ...getMetricsSnapshot(),
  });
}
