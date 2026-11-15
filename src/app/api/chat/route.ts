import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";
import { runBookingAgent } from "@/lib/agent/run-agent";
import { ChannelType, ConversationStatus, MessageRole } from "@prisma/client";

const bodySchema = z.object({
  externalId: z.string().min(8).max(80),
  message: z.string().min(1).max(2000),
  customerName: z.string().max(80).optional(),
  customerPhone: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const business = await getDemoBusiness();
    const { externalId, message, customerName, customerPhone } = parsed.data;

    const conversation = await prisma.conversation.upsert({
      where: {
        channel_externalId: {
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

    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: MessageRole.USER,
        content: message,
      },
    });

    let reply: string;

    if (conversation.status === ConversationStatus.HUMAN) {
      reply =
        "Thanks — a team member has this chat. They'll reply here from the staff inbox.";
    } else if (conversation.status === ConversationStatus.CLOSED) {
      reply = "This conversation is closed. Start a new chat from the demo page.";
    } else {
      reply = await runBookingAgent({
        businessId: business.id,
        conversationId: conversation.id,
        userText: message,
      });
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

    return NextResponse.json({
      conversationId: refreshed.id,
      status: refreshed.status,
      reply,
    });
  } catch (error) {
    console.error("[chat]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to process message",
      },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const externalId = searchParams.get("externalId");
  if (!externalId) {
    return NextResponse.json({ error: "externalId required" }, { status: 400 });
  }

  const conversation = await prisma.conversation.findUnique({
    where: {
      channel_externalId: {
        channel: ChannelType.WEBCHAT,
        externalId,
      },
    },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!conversation) {
    return NextResponse.json({ messages: [], status: "BOT" });
  }

  return NextResponse.json({
    conversationId: conversation.id,
    status: conversation.status,
    messages: conversation.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt.toISOString(),
    })),
  });
}
