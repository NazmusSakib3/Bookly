import {
  addMinutes,
  format,
  isBefore,
  parse,
  setHours,
  setMinutes,
  setSeconds,
  startOfDay,
} from "date-fns";
import { prisma } from "@/lib/db/prisma";
import type { TimeSlot, WorkingHours } from "@/lib/booking/types";
import { BookingStatus } from "@prisma/client";

const SLOT_STEP_MIN = 15;
const ACTIVE_STATUSES: BookingStatus[] = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
];

function parseHm(base: Date, hm: string): Date {
  const parsed = parse(hm, "HH:mm", base);
  return setSeconds(setMinutes(setHours(base, parsed.getHours()), parsed.getMinutes()), 0);
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export async function getOpenSlots(params: {
  businessId: string;
  serviceId: string;
  date: Date;
  staffId?: string;
}): Promise<TimeSlot[]> {
  const service = await prisma.service.findFirst({
    where: {
      id: params.serviceId,
      businessId: params.businessId,
      active: true,
    },
  });
  if (!service) {
    throw new Error("Service not found");
  }

  const day = startOfDay(params.date);
  const weekday = String(day.getDay());
  const dayEnd = addMinutes(day, 24 * 60);

  const staffList = await prisma.staff.findMany({
    where: {
      businessId: params.businessId,
      active: true,
      ...(params.staffId ? { id: params.staffId } : {}),
    },
  });

  const bookings = await prisma.booking.findMany({
    where: {
      businessId: params.businessId,
      status: { in: ACTIVE_STATUSES },
      startsAt: { lt: dayEnd },
      endsAt: { gt: day },
      ...(params.staffId ? { staffId: params.staffId } : {}),
      staffId: { in: staffList.map((s) => s.id) },
    },
  });

  const slots: TimeSlot[] = [];

  for (const staff of staffList) {
    const hours = staff.workingHours as WorkingHours;
    const windows = hours[weekday] ?? [];
    const staffBookings = bookings.filter((b) => b.staffId === staff.id);

    for (const [startHm, endHm] of windows) {
      let cursor = parseHm(day, startHm);
      const windowEnd = parseHm(day, endHm);

      while (true) {
        const slotEnd = addMinutes(cursor, service.durationMin);
        if (slotEnd > windowEnd) break;

        const conflict = staffBookings.some((b) =>
          overlaps(cursor, slotEnd, b.startsAt, b.endsAt),
        );

        if (!conflict && !isBefore(cursor, new Date())) {
          slots.push({
            startsAt: new Date(cursor),
            endsAt: slotEnd,
            staffId: staff.id,
            staffName: staff.name,
          });
        }

        cursor = addMinutes(cursor, SLOT_STEP_MIN);
      }
    }
  }

  return slots.sort((a, b) => +a.startsAt - +b.startsAt);
}

export async function hasStaffConflict(params: {
  staffId: string;
  startsAt: Date;
  endsAt: Date;
  excludeBookingId?: string;
}): Promise<boolean> {
  const conflict = await prisma.booking.findFirst({
    where: {
      staffId: params.staffId,
      status: { in: ACTIVE_STATUSES },
      startsAt: { lt: params.endsAt },
      endsAt: { gt: params.startsAt },
      ...(params.excludeBookingId
        ? { id: { not: params.excludeBookingId } }
        : {}),
    },
    select: { id: true },
  });
  return Boolean(conflict);
}

export async function createBookingSafe(params: {
  businessId: string;
  serviceId: string;
  staffId: string;
  customerName: string;
  customerPhone: string;
  startsAt: Date;
  conversationId?: string;
  notes?: string;
}) {
  const service = await prisma.service.findFirst({
    where: {
      id: params.serviceId,
      businessId: params.businessId,
      active: true,
    },
  });
  if (!service) {
    throw new Error("Service not found");
  }

  const staff = await prisma.staff.findFirst({
    where: {
      id: params.staffId,
      businessId: params.businessId,
      active: true,
    },
  });
  if (!staff) {
    throw new Error("Staff not found");
  }

  const endsAt = addMinutes(params.startsAt, service.durationMin);
  const conflict = await hasStaffConflict({
    staffId: params.staffId,
    startsAt: params.startsAt,
    endsAt,
  });
  if (conflict) {
    throw new Error("That time slot is no longer available");
  }

  return prisma.booking.create({
    data: {
      businessId: params.businessId,
      serviceId: params.serviceId,
      staffId: params.staffId,
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      startsAt: params.startsAt,
      endsAt,
      status: BookingStatus.CONFIRMED,
      conversationId: params.conversationId,
      notes: params.notes,
    },
    include: {
      service: true,
      staff: true,
    },
  });
}

export function formatSlotLabel(slot: TimeSlot): string {
  return `${format(slot.startsAt, "EEE MMM d, HH:mm")} with ${slot.staffName}`;
}
