import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";
import { InboxClient } from "@/components/admin/InboxClient";
import { ConversationStatus, HandoffStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function AdminInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ biz?: string }>;
}) {
  const params = await searchParams;
  const business = await getDemoBusiness(params.biz);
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

  const payload = conversations.map((c) => ({
    id: c.id,
    status: c.status,
    customerName: c.customerName,
    customerPhone: c.customerPhone,
    externalId: c.externalId,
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
  }));

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Handoff inbox</h1>
        <p className="text-sm text-stone-500">
          {business.name} — conversations escalated from the booking agent
        </p>
      </div>
      <InboxClient conversations={payload} businessSlug={business.slug} />
    </div>
  );
}
