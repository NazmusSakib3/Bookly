import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { ConversationStatus, HandoffStatus, MessageRole } from "@prisma/client";

const replySchema = z.object({
  conversationId: z.string(),
  message: z.string().min(1).max(4000),
});

const resolveSchema = z.object({
  conversationId: z.string(),
  returnToBot: z.boolean().optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const action = body.action as string;

  if (action === "reply") {
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }

    await prisma.message.create({
      data: {
        conversationId: parsed.data.conversationId,
        role: MessageRole.STAFF,
        content: parsed.data.message,
      },
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "resolve") {
    const parsed = resolveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }

    await prisma.$transaction([
      prisma.handoff.updateMany({
        where: {
          conversationId: parsed.data.conversationId,
          status: HandoffStatus.OPEN,
        },
        data: {
          status: HandoffStatus.RESOLVED,
          resolvedAt: new Date(),
        },
      }),
      prisma.conversation.update({
        where: { id: parsed.data.conversationId },
        data: {
          status: parsed.data.returnToBot
            ? ConversationStatus.BOT
            : ConversationStatus.CLOSED,
        },
      }),
      prisma.message.create({
        data: {
          conversationId: parsed.data.conversationId,
          role: MessageRole.SYSTEM,
          content: parsed.data.returnToBot
            ? "Returned to Bookly bot"
            : "Conversation closed by staff",
        },
      }),
    ]);

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
