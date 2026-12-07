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
import { recordMetric } from "@/lib/observability/metrics";

const SLOT_STEP_MIN = 15;
const ACTIVE_STATUSES: BookingStatus[] = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
];

function parseHm(base: Date, hm: string): Date {
  const parsed = parse(hm, "HH:mm", base);
  return setSeconds(
    setMinutes(setHours(base, parsed.getHours()), parsed.getMinutes()),
    0,
  );
}

/** Half-open friendly overlap: [aStart, aEnd) overlaps [bStart, bEnd). */
export function intervalsOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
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
      staffId: { in: staffList.map((s) => s.id) },
      ...(params.staffId ? { staffId: params.staffId } : {}),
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
          intervalsOverlap(cursor, slotEnd, b.startsAt, b.endsAt),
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

function isExclusionViolation(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : String(error ?? "");
  return (
    message.includes("booking_staff_no_overlap") ||
    message.includes("23P01") ||
    message.includes("exclusion constraint") ||
    message.includes("conflicting key value")
  );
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
    recordMetric({
      type: "booking_conflict",
      detail: "app_check",
    });
    throw new Error("That time slot is no longer available");
  }

  try {
    const booking = await prisma.booking.create({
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
    recordMetric({ type: "booking_created", detail: booking.id });
    return booking;
  } catch (error) {
    if (isExclusionViolation(error)) {
      recordMetric({
        type: "booking_conflict",
        detail: "db_exclusion",
      });
      throw new Error("That time slot is no longer available");
    }
    throw error;
  }
}

export async function cancelBookingSafe(params: {
  businessId: string;
  bookingId: string;
  /** Optional verification — when set, must match the booking phone. */
  customerPhone?: string;
}) {
  if (!params.bookingId?.trim()) {
    return { error: "bookingId required" as const };
  }

  const booking = await prisma.booking.findFirst({
    where: {
      id: params.bookingId,
      businessId: params.businessId,
      status: { in: ACTIVE_STATUSES },
    },
    include: { service: true, staff: true },
  });

  if (!booking) {
    return { error: "No matching active booking found" as const };
  }

  if (
    params.customerPhone &&
    booking.customerPhone.replace(/\D/g, "") !==
      params.customerPhone.replace(/\D/g, "")
  ) {
    return { error: "Phone does not match booking" as const };
  }

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: { status: BookingStatus.CANCELLED },
    include: { service: true, staff: true },
  });

  return {
    ok: true as const,
    booking: updated,
    summary: `Cancelled ${updated.service.name} with ${updated.staff.name} on ${format(updated.startsAt, "EEE MMM d 'at' HH:mm")}`,
  };
}

export function formatSlotLabel(slot: TimeSlot): string {
  return `${format(slot.startsAt, "EEE MMM d, HH:mm")} with ${slot.staffName}`;
}
