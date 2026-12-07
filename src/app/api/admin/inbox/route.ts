import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";
import { ConversationStatus, HandoffStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const summaryOnly = searchParams.get("summary") === "1";
  const businessSlug = searchParams.get("businessSlug");

  const business = await getDemoBusiness(businessSlug);

  const openCount = await prisma.handoff.count({
    where: {
      status: HandoffStatus.OPEN,
      conversation: { businessId: business.id },
    },
  });

  if (summaryOnly) {
    return NextResponse.json({
      openCount,
      updatedAt: new Date().toISOString(),
    });
  }

  const conversations = await prisma.conversation.findMany({
    where: {
      businessId: business.id,
      OR: [
        { status: ConversationStatus.HUMAN },
        { handoffs: { some: { status: HandoffStatus.OPEN } } },
      ],
    },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      handoffs: {
        where: { status: HandoffStatus.OPEN },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({
    openCount,
    conversations: conversations.map((c) => ({
      id: c.id,
      status: c.status,
      customerName: c.customerName,
      customerPhone: c.customerPhone,
      externalId: c.externalId,
      updatedAt: c.updatedAt.toISOString(),
      messages: c.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        createdAt: m.createdAt.toISOString(),
      })),
      handoffs: c.handoffs.map((h) => ({
        id: h.id,
        reason: h.reason,
        status: h.status,
      })),
    })),
  });
}
