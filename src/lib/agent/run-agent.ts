import { generateText, stepCountIs, streamText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { prisma } from "@/lib/db/prisma";
import { createBookingTools } from "@/lib/agent/tools";
import { buildSystemPrompt } from "@/lib/agent/prompt";
import { runDemoAgent } from "@/lib/agent/demo-fallback";
import { recordMetric } from "@/lib/observability/metrics";

export type AgentMode = "openai" | "demo";

export type AgentResult = {
  text: string;
  mode: AgentMode;
  provider?: "openai" | "openrouter";
};

function getLlmConfig() {
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const explicitBase = process.env.OPENAI_BASE_URL?.trim();

  if (openRouterKey) {
    return {
      apiKey: openRouterKey,
      baseURL: explicitBase || "https://openrouter.ai/api/v1",
      model:
        process.env.OPENAI_MODEL?.trim() ||
        process.env.OPENROUTER_MODEL?.trim() ||
        "openai/gpt-4o-mini",
      provider: "openrouter" as const,
    };
  }

  if (openAiKey) {
    return {
      apiKey: openAiKey,
      baseURL: explicitBase || undefined,
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      provider: "openai" as const,
    };
  }

  return null;
}

export function getAgentMode(): AgentMode {
  return getLlmConfig() ? "openai" : "demo";
}

export function getAgentProvider(): "openai" | "openrouter" | null {
  return getLlmConfig()?.provider ?? null;
}

async function loadAgentContext(params: {
  businessId: string;
  conversationId: string;
}) {
  const business = await prisma.business.findUniqueOrThrow({
    where: { id: params.businessId },
  });

  const history = await prisma.message.findMany({
    where: { conversationId: params.conversationId },
    orderBy: { createdAt: "asc" },
    take: 40,
  });

  const messages = history
    .filter(
      (m) =>
        m.role === "USER" || m.role === "ASSISTANT" || m.role === "STAFF",
    )
    .map((m) => ({
      role: m.role === "USER" ? ("user" as const) : ("assistant" as const),
      content: m.content,
    }));

  return { business, messages };
}

function createLlmClient(
  config: NonNullable<ReturnType<typeof getLlmConfig>>,
) {
  return createOpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
    ...(config.provider === "openrouter"
      ? {
          headers: {
            "HTTP-Referer":
              process.env.AUTH_URL?.trim() ||
              "https://bookly-one-xi.vercel.app",
            "X-Title": "Bookly",
          },
        }
      : {}),
  });
}

async function chunkText(
  text: string,
  onToken: (token: string) => void | Promise<void>,
) {
  const parts = text.split(/(\s+)/);
  for (const part of parts) {
    if (!part) continue;
    await onToken(part);
  }
}

export async function runBookingAgent(params: {
  businessId: string;
  conversationId: string;
  userText: string;
}): Promise<AgentResult> {
  const started = Date.now();
  const { business, messages } = await loadAgentContext(params);
  const config = getLlmConfig();

  if (!config) {
    const text = await runDemoAgent({
      businessId: params.businessId,
      conversationId: params.conversationId,
      userText: params.userText,
      businessName: business.name,
    });
    recordMetric({
      type: "agent_turn",
      latencyMs: Date.now() - started,
      detail: "demo",
    });
    return { text, mode: "demo" };
  }

  const client = createLlmClient(config);
  const tools = createBookingTools({
    businessId: params.businessId,
    conversationId: params.conversationId,
  });

  try {
    const result = await generateText({
      model: client(config.model),
      system: buildSystemPrompt(business.name),
      messages,
      tools,
      stopWhen: stepCountIs(8),
    });

    recordMetric({
      type: "agent_turn",
      latencyMs: Date.now() - started,
      detail: config.provider,
      ok: true,
    });

    return {
      text:
        result.text.trim() ||
        "Done — let me know if you need anything else.",
      mode: "openai",
      provider: config.provider,
    };
  } catch (error) {
    console.error(`[agent:${config.provider}]`, error);
    const text = await runDemoAgent({
      businessId: params.businessId,
      conversationId: params.conversationId,
      userText: params.userText,
      businessName: business.name,
    });
    recordMetric({
      type: "agent_turn",
      latencyMs: Date.now() - started,
      detail: `${config.provider}_fallback`,
      ok: false,
    });
    return {
      text: `${text}\n\n(LLM call failed via ${config.provider} — fell back to demo mode. Check API key / model.)`,
      mode: "demo",
      provider: config.provider,
    };
  }
}

export async function streamBookingAgent(
  params: {
    businessId: string;
    conversationId: string;
    userText: string;
  },
  onToken: (token: string) => void | Promise<void>,
): Promise<AgentResult> {
  const started = Date.now();
  const { business, messages } = await loadAgentContext(params);
  const config = getLlmConfig();

  if (!config) {
    const text = await runDemoAgent({
      businessId: params.businessId,
      conversationId: params.conversationId,
      userText: params.userText,
      businessName: business.name,
    });
    await chunkText(text, onToken);
    recordMetric({
      type: "agent_turn",
      latencyMs: Date.now() - started,
      detail: "demo_stream",
    });
    return { text, mode: "demo" };
  }

  const client = createLlmClient(config);
  const tools = createBookingTools({
    businessId: params.businessId,
    conversationId: params.conversationId,
  });

  try {
    const result = streamText({
      model: client(config.model),
      system: buildSystemPrompt(business.name),
      messages,
      tools,
      stopWhen: stepCountIs(8),
    });

    let full = "";
    for await (const chunk of result.textStream) {
      full += chunk;
      await onToken(chunk);
    }

    const text =
      full.trim() ||
      (await result.text).trim() ||
      "Done — let me know if you need anything else.";

    if (!full.trim() && text) {
      await chunkText(text, onToken);
    }

    recordMetric({
      type: "agent_turn",
      latencyMs: Date.now() - started,
      detail: `${config.provider}_stream`,
      ok: true,
    });

    return {
      text,
      mode: "openai",
      provider: config.provider,
    };
  } catch (error) {
    console.error(`[agent:${config.provider}:stream]`, error);
    const text = await runDemoAgent({
      businessId: params.businessId,
      conversationId: params.conversationId,
      userText: params.userText,
      businessName: business.name,
    });
    const fallback = `${text}\n\n(LLM call failed via ${config.provider} — fell back to demo mode. Check API key / model.)`;
    await chunkText(fallback, onToken);
    recordMetric({
      type: "agent_turn",
      latencyMs: Date.now() - started,
      detail: `${config.provider}_stream_fallback`,
      ok: false,
    });
    return {
      text: fallback,
      mode: "demo",
      provider: config.provider,
    };
  }
}
