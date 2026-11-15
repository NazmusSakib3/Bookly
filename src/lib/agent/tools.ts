import { tool } from "ai";
import { z } from "zod";
import { addMinutes, format, parseISO } from "date-fns";
import { prisma } from "@/lib/db/prisma";
import {
  createBookingSafe,
  formatSlotLabel,
  getOpenSlots,
  hasStaffConflict,
} from "@/lib/booking/availability";
import { BookingStatus, ConversationStatus, HandoffStatus } from "@prisma/client";

export function createBookingTools(ctx: {
  businessId: string;
  conversationId: string;
}) {
  return {
    listServices: tool({
      description: "List active services offered by the business with duration and price.",
      inputSchema: z.object({}),
      execute: async () => {
        const services = await prisma.service.findMany({
          where: { businessId: ctx.businessId, active: true },
          orderBy: { name: "asc" },
        });
        return services.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
          durationMin: s.durationMin,
          price: (s.priceCents / 100).toFixed(2),
        }));
      },
    }),

    listStaff: tool({
      description: "List active staff who can take appointments.",
      inputSchema: z.object({}),
      execute: async () => {
        const staff = await prisma.staff.findMany({
          where: { businessId: ctx.businessId, active: true },
          orderBy: { name: "asc" },
        });
        return staff.map((s) => ({
          id: s.id,
          name: s.name,
          roleTitle: s.roleTitle,
        }));
      },
    }),

    checkAvailability: tool({
      description:
        "Check open appointment slots for a service on a given date (YYYY-MM-DD). Optionally filter by staffId.",
      inputSchema: z.object({
        serviceId: z.string(),
        date: z.string().describe("ISO date YYYY-MM-DD"),
        staffId: z.string().optional(),
      }),
      execute: async ({ serviceId, date, staffId }) => {
        const day = parseISO(date);
        if (Number.isNaN(+day)) {
          return { error: "Invalid date. Use YYYY-MM-DD." };
        }
        const slots = await getOpenSlots({
          businessId: ctx.businessId,
          serviceId,
          date: day,
          staffId,
        });
        const limited = slots.slice(0, 12);
        return {
          count: limited.length,
          slots: limited.map((slot) => ({
            startsAt: slot.startsAt.toISOString(),
            endsAt: slot.endsAt.toISOString(),
            staffId: slot.staffId,
            staffName: slot.staffName,
            label: formatSlotLabel(slot),
          })),
        };
      },
    }),

    createBooking: tool({
      description:
        "Create a confirmed booking. Requires serviceId, staffId, startsAt (ISO), customerName, customerPhone.",
      inputSchema: z.object({
        serviceId: z.string(),
        staffId: z.string(),
        startsAt: z.string().describe("ISO datetime"),
        customerName: z.string(),
        customerPhone: z.string(),
        notes: z.string().optional(),
      }),
      execute: async (input) => {
        try {
          const startsAt = parseISO(input.startsAt);
          if (Number.isNaN(+startsAt)) {
            return { error: "Invalid startsAt. Use an ISO datetime." };
          }
          const booking = await createBookingSafe({
            businessId: ctx.businessId,
            serviceId: input.serviceId,
            staffId: input.staffId,
            customerName: input.customerName,
            customerPhone: input.customerPhone,
            startsAt,
            conversationId: ctx.conversationId,
            notes: input.notes,
          });

          await prisma.conversation.update({
            where: { id: ctx.conversationId },
            data: {
              customerName: input.customerName,
              customerPhone: input.customerPhone,
            },
          });

          return {
            ok: true,
            bookingId: booking.id,
            summary: `${booking.service.name} with ${booking.staff.name} on ${format(booking.startsAt, "EEE MMM d 'at' HH:mm")}`,
            startsAt: booking.startsAt.toISOString(),
            endsAt: booking.endsAt.toISOString(),
          };
        } catch (error) {
          return {
            error: error instanceof Error ? error.message : "Could not create booking",
          };
        }
      },
    }),

    cancelBooking: tool({
      description: "Cancel a booking by id, or by customer phone + upcoming time.",
      inputSchema: z.object({
        bookingId: z.string().optional(),
        customerPhone: z.string().optional(),
      }),
      execute: async ({ bookingId, customerPhone }) => {
        const booking = await prisma.booking.findFirst({
          where: {
            businessId: ctx.businessId,
            status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
            ...(bookingId
              ? { id: bookingId }
              : customerPhone
                ? { customerPhone }
                : { id: "__missing__" }),
          },
          include: { service: true, staff: true },
          orderBy: { startsAt: "asc" },
        });

        if (!booking) {
          return { error: "No matching active booking found" };
        }

        await prisma.booking.update({
          where: { id: booking.id },
          data: { status: BookingStatus.CANCELLED },
        });

        return {
          ok: true,
          bookingId: booking.id,
          summary: `Cancelled ${booking.service.name} with ${booking.staff.name} on ${format(booking.startsAt, "EEE MMM d 'at' HH:mm")}`,
        };
      },
    }),

    rescheduleBooking: tool({
      description: "Move an existing booking to a new staff/time slot.",
      inputSchema: z.object({
        bookingId: z.string(),
        staffId: z.string(),
        startsAt: z.string().describe("ISO datetime"),
      }),
      execute: async ({ bookingId, staffId, startsAt: startsAtRaw }) => {
        const booking = await prisma.booking.findFirst({
          where: {
            id: bookingId,
            businessId: ctx.businessId,
            status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
          },
          include: { service: true },
        });
        if (!booking) {
          return { error: "Booking not found" };
        }

        const startsAt = parseISO(startsAtRaw);
        if (Number.isNaN(+startsAt)) {
          return { error: "Invalid startsAt" };
        }
        const endsAt = addMinutes(startsAt, booking.service.durationMin);
        const conflict = await hasStaffConflict({
          staffId,
          startsAt,
          endsAt,
          excludeBookingId: booking.id,
        });
        if (conflict) {
          return { error: "That time slot is no longer available" };
        }

        const updated = await prisma.booking.update({
          where: { id: booking.id },
          data: { staffId, startsAt, endsAt },
          include: { service: true, staff: true },
        });

        return {
          ok: true,
          bookingId: updated.id,
          summary: `Rescheduled ${updated.service.name} with ${updated.staff.name} to ${format(updated.startsAt, "EEE MMM d 'at' HH:mm")}`,
        };
      },
    }),

    escalateToHuman: tool({
      description:
        "Hand the conversation to a human staff member. Use for complaints, medical/legal questions, or when the user asks for a person.",
      inputSchema: z.object({
        reason: z.string(),
      }),
      execute: async ({ reason }) => {
        await prisma.$transaction([
          prisma.conversation.update({
            where: { id: ctx.conversationId },
            data: { status: ConversationStatus.HUMAN },
          }),
          prisma.handoff.create({
            data: {
              conversationId: ctx.conversationId,
              reason,
              status: HandoffStatus.OPEN,
            },
          }),
          prisma.message.create({
            data: {
              conversationId: ctx.conversationId,
              role: "SYSTEM",
              content: `Escalated to human staff: ${reason}`,
            },
          }),
        ]);

        return {
          ok: true,
          message:
            "A team member will continue this chat shortly. You can keep typing and they will see your messages.",
        };
      },
    }),
  };
}

export type BookingTools = ReturnType<typeof createBookingTools>;
