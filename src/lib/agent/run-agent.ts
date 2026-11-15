import { generateText, stepCountIs } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { prisma } from "@/lib/db/prisma";
import { createBookingTools } from "@/lib/agent/tools";
import { buildSystemPrompt } from "@/lib/agent/prompt";
import { runDemoAgent } from "@/lib/agent/demo-fallback";

export async function runBookingAgent(params: {
  businessId: string;
  conversationId: string;
  userText: string;
}): Promise<string> {
  const business = await prisma.business.findUniqueOrThrow({
    where: { id: params.businessId },
  });

  const history = await prisma.message.findMany({
    where: { conversationId: params.conversationId },
    orderBy: { createdAt: "asc" },
    take: 40,
  });

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return runDemoAgent({
      businessId: params.businessId,
      conversationId: params.conversationId,
      userText: params.userText,
      businessName: business.name,
    });
  }

  const openai = createOpenAI({ apiKey });
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const tools = createBookingTools({
    businessId: params.businessId,
    conversationId: params.conversationId,
  });

  const result = await generateText({
    model: openai(model),
    system: buildSystemPrompt(business.name),
    messages: history
      .filter((m) => m.role === "USER" || m.role === "ASSISTANT" || m.role === "STAFF")
      .map((m) => ({
        role: m.role === "USER" ? ("user" as const) : ("assistant" as const),
        content: m.content,
      })),
    tools,
    stopWhen: stepCountIs(8),
  });

  return result.text.trim() || "Done — let me know if you need anything else.";
}
