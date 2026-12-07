import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";
import {
  getAgentMode,
  streamBookingAgent,
} from "@/lib/agent/run-agent";
import {
  attachCardsToMessages,
  findBookingCard,
} from "@/lib/booking/confirmation";
import { ChannelType, ConversationStatus, MessageRole } from "@prisma/client";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";

/** Allow enough time for tool-calling loops on Vercel (Pro+; Hobby may still cap lower). */
export const maxDuration = 60;

const bodySchema = z.object({
  externalId: z.string().min(8).max(80),
  message: z.string().min(1).max(2000),
  customerName: z.string().max(80).optional(),
  customerPhone: z.string().max(40).optional(),
  businessSlug: z.string().max(80).optional(),
});

type StreamEvent =
  | { type: "meta"; conversationId: string; agentMode: string; status: string }
  | { type: "token"; text: string }
  | {
      type: "done";
      conversationId: string;
      status: string;
      reply: string;
      agentMode: string;
      booking: Awaited<ReturnType<typeof findBookingCard>>;
    }
  | { type: "error"; error: string };

function encodeSse(event: StreamEvent): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

export async function POST(request: Request) {
  const limited = rateLimit({
    key: clientKey(request, "chat"),
    limit: 40,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      },
    );
  }

  let parsedBody: z.infer<typeof bodySchema>;
  try {
    const json = await request.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    parsedBody = parsed.data;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent) => {
        controller.enqueue(encodeSse(event));
      };

      try {
        const { externalId, message, customerName, customerPhone, businessSlug } =
          parsedBody;
        const business = await getDemoBusiness(businessSlug);

        const conversation = await prisma.conversation.upsert({
          where: {
            businessId_channel_externalId: {
              businessId: business.id,
              channel: ChannelType.WEBCHAT,
              externalId,
            },
          },
          create: {
            businessId: business.id,
            channel: ChannelType.WEBCHAT,
            externalId,
            customerName,
            customerPhone,
            status: ConversationStatus.BOT,
          },
          update: {
            ...(customerName ? { customerName } : {}),
            ...(customerPhone ? { customerPhone } : {}),
          },
        });

        if (conversation.businessId !== business.id) {
          send({ type: "error", error: "Conversation not found" });
          return;
        }

        const userMessage = await prisma.message.create({
          data: {
            conversationId: conversation.id,
            role: MessageRole.USER,
            content: message,
          },
        });

        let agentMode = getAgentMode();
        send({
          type: "meta",
          conversationId: conversation.id,
          agentMode,
          status: conversation.status,
        });

        let reply: string;

        if (conversation.status === ConversationStatus.HUMAN) {
          reply =
            "Thanks — a team member has this chat. They'll reply here from the staff inbox.";
          await sendChunked(reply, send);
        } else if (conversation.status === ConversationStatus.CLOSED) {
          reply =
            "This conversation is closed. Start a new chat from the demo page.";
          await sendChunked(reply, send);
        } else {
          const result = await streamBookingAgent(
            {
              businessId: business.id,
              conversationId: conversation.id,
              userText: message,
            },
            async (token) => {
              send({ type: "token", text: token });
            },
          );
          reply = result.text;
          agentMode = result.mode;
        }

        await prisma.message.create({
          data: {
            conversationId: conversation.id,
            role: MessageRole.ASSISTANT,
            content: reply,
          },
        });

        const refreshed = await prisma.conversation.findUniqueOrThrow({
          where: { id: conversation.id },
        });

        const booking = await findBookingCard({
          conversationId: refreshed.id,
          after: userMessage.createdAt,
          reply,
        });

        send({
          type: "done",
          conversationId: refreshed.id,
          status: refreshed.status,
          reply,
          agentMode,
          booking,
        });
      } catch (error) {
        console.error("[chat]", error);
        send({
          type: "error",
          error: "Failed to process message",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

async function sendChunked(
  text: string,
  send: (event: StreamEvent) => void,
) {
  const parts = text.split(/(\s+)/);
  for (const part of parts) {
    if (part) send({ type: "token", text: part });
  }
}

export async function GET(request: Request) {
  const limited = rateLimit({
    key: clientKey(request, "chat-get"),
    limit: 120,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const externalId = searchParams.get("externalId");
  const businessSlug = searchParams.get("businessSlug");
  if (!externalId) {
    return NextResponse.json({ error: "externalId required" }, { status: 400 });
  }

  const business = await getDemoBusiness(businessSlug);

  const conversation = await prisma.conversation.findUnique({
    where: {
      businessId_channel_externalId: {
        businessId: business.id,
        channel: ChannelType.WEBCHAT,
        externalId,
      },
    },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!conversation) {
    return NextResponse.json({
      messages: [],
      status: "BOT",
      agentMode: getAgentMode(),
      business: { slug: business.slug, name: business.name },
    });
  }

  const baseMessages = conversation.messages.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    createdAt: m.createdAt.toISOString(),
  }));

  const messages = await attachCardsToMessages(conversation.id, baseMessages);

  return NextResponse.json({
    conversationId: conversation.id,
    status: conversation.status,
    agentMode: getAgentMode(),
    business: { slug: business.slug, name: business.name },
    messages,
  });
}
