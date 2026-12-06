import { addDays, nextMonday, setHours, setMinutes, setSeconds } from "date-fns";
import { beforeAll, describe, expect, it } from "vitest";
import { config as loadEnv } from "dotenv";
import { POST } from "@/app/api/bookings/route";
import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";

loadEnv({ path: ".env" });

function mondayAt(hour: number, minute = 0) {
  const day = nextMonday(addDays(new Date(), 14));
  return setSeconds(setMinutes(setHours(day, hour), minute), 0);
}

describe("API e2e: book → cancel", () => {
  let serviceId = "";
  let staffId = "";

  beforeAll(async () => {
    const business = await getDemoBusiness();
    const service = await prisma.service.findFirst({
      where: { businessId: business.id, name: "Haircut", active: true },
    });
    const staff = await prisma.staff.findFirst({
      where: { businessId: business.id, active: true },
    });
    if (!service || !staff) {
      throw new Error("Seed data missing — run npm run db:seed");
    }
    serviceId = service.id;
    staffId = staff.id;
  });

  it("creates then cancels a booking through /api/bookings", async () => {
    const startsAt = mondayAt(10, 0);

    const createRes = await POST(
      new Request("http://localhost/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          serviceId,
          staffId,
          startsAt: startsAt.toISOString(),
          customerName: "E2E Guest",
          customerPhone: "+15550008001",
        }),
      }),
    );

    expect(createRes.status).toBe(200);
    const created = await createRes.json();
    expect(created.ok).toBe(true);
    expect(created.booking.id).toBeTruthy();
    expect(created.booking.status).toBe("CONFIRMED");

    const cancelRes = await POST(
      new Request("http://localhost/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cancel",
          bookingId: created.booking.id,
        }),
      }),
    );

    expect(cancelRes.status).toBe(200);
    const cancelled = await cancelRes.json();
    expect(cancelled.ok).toBe(true);
    expect(cancelled.status).toBe("CANCELLED");

    const row = await prisma.booking.findUniqueOrThrow({
      where: { id: created.booking.id },
    });
    expect(row.status).toBe("CANCELLED");
  });
});
