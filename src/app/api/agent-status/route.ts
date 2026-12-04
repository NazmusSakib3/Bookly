import { NextResponse } from "next/server";
import { getAgentMode, getAgentProvider } from "@/lib/agent/run-agent";

export async function GET() {
  const mode = getAgentMode();
  const provider = getAgentProvider();
  const model =
    mode === "openai"
      ? process.env.OPENAI_MODEL?.trim() ||
        process.env.OPENROUTER_MODEL?.trim() ||
        (provider === "openrouter" ? "openai/gpt-4o-mini" : "gpt-4o-mini")
      : null;

  return NextResponse.json({
    mode,
    provider,
    model,
    label:
      mode === "openai"
        ? provider === "openrouter"
          ? "AI agent (OpenRouter)"
          : "AI agent"
        : "Demo mode",
  });
}
