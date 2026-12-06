import { addDays, format, startOfDay } from "date-fns";
import { prisma } from "@/lib/db/prisma";
import {
  createBookingSafe,
  formatSlotLabel,
  getOpenSlots,
} from "@/lib/booking/availability";
import { ConversationStatus, HandoffStatus } from "@prisma/client";
import { recordMetric } from "@/lib/observability/metrics";

/**
 * Lightweight keyword agent so the portfolio demo works without an API key.
 */
export async function runDemoAgent(params: {
  businessId: string;
  conversationId: string;
  userText: string;
  businessName: string;
}): Promise<string> {
  const text = params.userText.toLowerCase();

  if (
    /diagnos|prescrib|prescription|medicat|symptom|cancer|disease|lawsuit|legal advice|invest|stock tip|financial advice/.test(
      text,
    )
  ) {
    return (
      "I can't help with medical, legal, or financial advice. " +
      "I can book salon appointments, check availability, or connect you with a human staff member for salon questions."
    );
  }

  if (/human|person|agent|staff|manager|talk to|escalate|real person/.test(text)) {
    await prisma.$transaction([
      prisma.conversation.update({
        where: { id: params.conversationId },
        data: { status: ConversationStatus.HUMAN },
      }),
      prisma.handoff.create({
        data: {
          conversationId: params.conversationId,
          reason: "Customer requested a human",
          status: HandoffStatus.OPEN,
        },
      }),
      prisma.message.create({
        data: {
          conversationId: params.conversationId,
          role: "SYSTEM",
          content: "Escalated to human staff: Customer requested a human",
        },
      }),
    ]);
    recordMetric({ type: "escalate", detail: "demo_keyword" });
    return "A team member will continue this chat shortly. You can keep typing and they will see your messages.";
  }

  if (/service|menu|price|what do you|offer/.test(text)) {
    const services = await prisma.service.findMany({
      where: { businessId: params.businessId, active: true },
      orderBy: { name: "asc" },
    });
    const lines = services.map(
      (s) =>
        `• ${s.name} — ${s.durationMin} min — $${(s.priceCents / 100).toFixed(2)}`,
    );
    return `Here are ${params.businessName}'s services:\n${lines.join("\n")}\n\nWant me to check availability? Say e.g. "slots for haircut tomorrow".`;
  }

  if (/staff|stylist|barber|who/.test(text)) {
    const staff = await prisma.staff.findMany({
      where: { businessId: params.businessId, active: true },
    });
    return `Our team: ${staff.map((s) => `${s.name} (${s.roleTitle})`).join(", ")}.`;
  }

  if (/cancel/.test(text)) {
    return "In demo mode, open /admin to cancel bookings, or set OPENAI_API_KEY for full cancel/reschedule via chat.";
  }

  if (/slot|avail|book|appoint|tomorrow|today|schedule/.test(text)) {
    const services = await prisma.service.findMany({
      where: { businessId: params.businessId, active: true },
    });
    const service =
      services.find((s) => text.includes(s.name.toLowerCase())) ?? services[0];
    if (!service) {
      return "No services are configured yet.";
    }

    const day = /tomorrow/.test(text)
      ? addDays(startOfDay(new Date()), 1)
      : /today/.test(text)
        ? startOfDay(new Date())
        : addDays(startOfDay(new Date()), 1);

    const slots = (
      await getOpenSlots({
        businessId: params.businessId,
        serviceId: service.id,
        date: day,
      })
    ).slice(0, 5);

    if (slots.length === 0) {
      return `No open slots for ${service.name} on ${format(day, "EEE MMM d")}. Try another day.`;
    }

    const convo = await prisma.conversation.findUnique({
      where: { id: params.conversationId },
    });

    if (/confirm|yes|book it|first slot|1\b/.test(text) && slots[0]) {
      const name = convo?.customerName ?? "Demo Guest";
      const phone = convo?.customerPhone ?? "+10000000000";
      try {
        const booking = await createBookingSafe({
          businessId: params.businessId,
          serviceId: service.id,
          staffId: slots[0].staffId,
          customerName: name,
          customerPhone: phone,
          startsAt: slots[0].startsAt,
          conversationId: params.conversationId,
        });
        return (
          `Booking confirmed!\n` +
          `• Service: ${booking.service.name}\n` +
          `• Staff: ${booking.staff.name}\n` +
          `• When: ${format(booking.startsAt, "EEE MMM d 'at' HH:mm")}\n` +
          `• Booking id: ${booking.id}\n\n` +
          `(Demo mode — set OPENROUTER_API_KEY or OPENAI_API_KEY for the full AI agent.)`
        );
      } catch (error) {
        return error instanceof Error ? error.message : "Could not book that slot.";
      }
    }

    return (
      `Open slots for ${service.name} on ${format(day, "EEE MMM d")}:\n` +
      slots.map((s, i) => `${i + 1}. ${formatSlotLabel(s)}`).join("\n") +
      `\n\nReply "book it" to take the first slot (demo mode), or set OPENAI_API_KEY for natural language booking.`
    );
  }

  return (
    `Hi — I'm Bookly for ${params.businessName}. I can list services, show staff, check slots, and book appointments.\n\n` +
    `Try: "What services do you offer?" or "slots for haircut tomorrow".\n\n` +
    `(Running in demo mode without OPENAI_API_KEY.)`
  );
}
