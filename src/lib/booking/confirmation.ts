import { prisma } from "@/lib/db/prisma";
import { BookingStatus } from "@prisma/client";

export type BookingCardPayload = {
  id: string;
  service: string;
  staff: string;
  startsAt: string;
  endsAt: string;
  status: string;
};

const CONFIRM_RE = /booked|booking id|confirmed|rescheduled/i;

export function replyLooksLikeConfirmation(reply: string): boolean {
  return CONFIRM_RE.test(reply);
}

export async function findBookingCard(params: {
  conversationId: string;
  after: Date;
  reply: string;
}): Promise<BookingCardPayload | null> {
  if (!replyLooksLikeConfirmation(params.reply)) {
    return null;
  }

  const booking = await prisma.booking.findFirst({
    where: {
      conversationId: params.conversationId,
      status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
      OR: [
        { createdAt: { gte: params.after } },
        { updatedAt: { gte: params.after } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    include: { service: true, staff: true },
  });

  if (!booking) {
    return null;
  }

  return {
    id: booking.id,
    service: booking.service.name,
    staff: booking.staff.name,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    status: booking.status,
  };
}

export async function attachCardsToMessages(
  conversationId: string,
  messages: Array<{
    id: string;
    role: string;
    content: string;
    createdAt: string;
  }>,
): Promise<
  Array<{
    id: string;
    role: string;
    content: string;
    createdAt: string;
    booking?: BookingCardPayload | null;
  }>
> {
  const bookings = await prisma.booking.findMany({
    where: {
      conversationId,
      status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
    },
    orderBy: { createdAt: "asc" },
    include: { service: true, staff: true },
  });

  if (bookings.length === 0) {
    return messages.map((m) => ({ ...m, booking: null }));
  }

  const used = new Set<string>();
  return messages.map((m) => {
    if (m.role !== "ASSISTANT" || !replyLooksLikeConfirmation(m.content)) {
      return { ...m, booking: null };
    }

    const msgTime = new Date(m.createdAt).getTime();
    const match = bookings.find((b) => {
      if (used.has(b.id)) return false;
      const created = b.createdAt.getTime();
      const updated = b.updatedAt.getTime();
      return (
        Math.abs(created - msgTime) < 120_000 ||
        Math.abs(updated - msgTime) < 120_000 ||
        created <= msgTime + 5_000
      );
    });

    if (!match) {
      return { ...m, booking: null };
    }

    used.add(match.id);
    return {
      ...m,
      booking: {
        id: match.id,
        service: match.service.name,
        staff: match.staff.name,
        startsAt: match.startsAt.toISOString(),
        endsAt: match.endsAt.toISOString(),
        status: match.status,
      },
    };
  });
}
