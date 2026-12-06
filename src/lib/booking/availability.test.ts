import { addMinutes } from "date-fns";
import { beforeAll, describe, expect, it } from "vitest";
import { config as loadEnv } from "dotenv";
import { BookingStatus } from "@prisma/client";
import {
  createBookingSafe,
  hasStaffConflict,
  intervalsOverlap,
} from "@/lib/booking/availability";
import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";

loadEnv({ path: ".env" });

describe("intervalsOverlap", () => {
  it("detects overlapping intervals", () => {
    const a0 = new Date("2026-12-10T10:00:00.000Z");
    const a1 = new Date("2026-12-10T10:45:00.000Z");
    const b0 = new Date("2026-12-10T10:30:00.000Z");
    const b1 = new Date("2026-12-10T11:00:00.000Z");
    expect(intervalsOverlap(a0, a1, b0, b1)).toBe(true);
  });

  it("allows back-to-back slots", () => {
    const a0 = new Date("2026-12-10T10:00:00.000Z");
    const a1 = new Date("2026-12-10T10:45:00.000Z");
    const b0 = new Date("2026-12-10T10:45:00.000Z");
    const b1 = new Date("2026-12-10T11:30:00.000Z");
    expect(intervalsOverlap(a0, a1, b0, b1)).toBe(false);
  });

  it("rejects containment overlaps", () => {
    const a0 = new Date("2026-12-10T10:00:00.000Z");
    const a1 = new Date("2026-12-10T11:00:00.000Z");
    const b0 = new Date("2026-12-10T10:15:00.000Z");
    const b1 = new Date("2026-12-10T10:30:00.000Z");
    expect(intervalsOverlap(a0, a1, b0, b1)).toBe(true);
  });
});

describe("staff booking conflicts (db)", () => {
  let businessId = "";
  let serviceId = "";
  let staffId = "";

  beforeAll(async () => {
    const business = await getDemoBusiness();
    const service = await prisma.service.findFirst({
      where: { businessId: business.id, active: true },
    });
    const staff = await prisma.staff.findFirst({
      where: { businessId: business.id, active: true },
    });
    if (!service || !staff) {
      throw new Error("Seed data missing — run npm run db:seed");
    }
    businessId = business.id;
    serviceId = service.id;
    staffId = staff.id;
  });

  it("hasStaffConflict finds overlapping active bookings", async () => {
    const startsAt = new Date("2030-06-02T09:00:00.000Z");
    const endsAt = addMinutes(startsAt, 45);

    const booking = await prisma.booking.create({
      data: {
        businessId,
        serviceId,
        staffId,
        customerName: "Conflict Fixture",
        customerPhone: "+15550007001",
        startsAt,
        endsAt,
        status: BookingStatus.CONFIRMED,
      },
    });

    try {
      const conflict = await hasStaffConflict({
        staffId,
        startsAt: addMinutes(startsAt, 15),
        endsAt: addMinutes(startsAt, 60),
      });
      expect(conflict).toBe(true);

      const clear = await hasStaffConflict({
        staffId,
        startsAt: endsAt,
        endsAt: addMinutes(endsAt, 45),
      });
      expect(clear).toBe(false);
    } finally {
      await prisma.booking.delete({ where: { id: booking.id } });
    }
  });

  it("createBookingSafe rejects overlapping bookings", async () => {
    const startsAt = new Date("2030-06-03T09:00:00.000Z");

    const first = await createBookingSafe({
      businessId,
      serviceId,
      staffId,
      customerName: "First Guest",
      customerPhone: "+15550007002",
      startsAt,
    });

    try {
      await expect(
        createBookingSafe({
          businessId,
          serviceId,
          staffId,
          customerName: "Second Guest",
          customerPhone: "+15550007003",
          startsAt: addMinutes(startsAt, 15),
        }),
      ).rejects.toThrow(/no longer available/i);
    } finally {
      await prisma.booking.delete({ where: { id: first.id } });
    }
  });
});
