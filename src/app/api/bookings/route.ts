import { NextResponse } from "next/server";
import { z } from "zod";
import { getDemoBusiness } from "@/lib/business";
import {
  cancelBookingSafe,
  createBookingSafe,
} from "@/lib/booking/availability";
import { isRelaxedRuntime } from "@/lib/security/env";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";

/**
 * Small booking API used for e2e tests and integrations.
 * Requires Authorization: Bearer <BOOKLY_API_TOKEN> outside development/test.
 */
const createSchema = z.object({
  action: z.literal("create"),
  serviceId: z.string(),
  staffId: z.string(),
  startsAt: z.string(),
  customerName: z.string().min(1),
  customerPhone: z.string().min(3),
  conversationId: z.string().optional(),
  notes: z.string().optional(),
});

const cancelSchema = z.object({
  action: z.literal("cancel"),
  bookingId: z.string().min(1),
  customerPhone: z.string().optional(),
});

function authorize(request: Request): boolean {
  const expected = process.env.BOOKLY_API_TOKEN?.trim();
  if (!expected) {
    // Fail closed on deployed/production runtimes.
    return isRelaxedRuntime();
  }
  const header = request.headers.get("authorization") || "";
  return header === `Bearer ${expected}`;
}

export async function POST(request: Request) {
  const limited = rateLimit({
    key: clientKey(request, "bookings"),
    limit: 30,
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

  if (!authorize(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const business = await getDemoBusiness();

    if (body?.action === "create") {
      const parsed = createSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid create body" }, { status: 400 });
      }
      const startsAt = new Date(parsed.data.startsAt);
      if (Number.isNaN(+startsAt)) {
        return NextResponse.json({ error: "Invalid startsAt" }, { status: 400 });
      }

      const booking = await createBookingSafe({
        businessId: business.id,
        serviceId: parsed.data.serviceId,
        staffId: parsed.data.staffId,
        customerName: parsed.data.customerName,
        customerPhone: parsed.data.customerPhone,
        startsAt,
        conversationId: parsed.data.conversationId,
        notes: parsed.data.notes,
      });

      return NextResponse.json({
        ok: true,
        booking: {
          id: booking.id,
          serviceId: booking.serviceId,
          staffId: booking.staffId,
          startsAt: booking.startsAt.toISOString(),
          endsAt: booking.endsAt.toISOString(),
          status: booking.status,
        },
      });
    }

    if (body?.action === "cancel") {
      const parsed = cancelSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid cancel body — bookingId required" },
          { status: 400 },
        );
      }

      const result = await cancelBookingSafe({
        businessId: business.id,
        bookingId: parsed.data.bookingId,
        customerPhone: parsed.data.customerPhone,
      });

      if ("error" in result) {
        return NextResponse.json(result, { status: 404 });
      }

      return NextResponse.json({
        ok: true,
        bookingId: result.booking.id,
        status: result.booking.status,
        summary: result.summary,
      });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Booking request failed",
      },
      { status: 409 },
    );
  }
}
