import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { WorkingHours } from "../src/lib/booking/types";

const prisma = new PrismaClient();

const weekdayNineToSix: WorkingHours = {
  "0": [],
  "1": [["09:00", "18:00"]],
  "2": [["09:00", "18:00"]],
  "3": [["09:00", "18:00"]],
  "4": [["09:00", "18:00"]],
  "5": [["09:00", "18:00"]],
  "6": [["10:00", "16:00"]],
};

const gymHours: WorkingHours = {
  "0": [["08:00", "14:00"]],
  "1": [["06:00", "21:00"]],
  "2": [["06:00", "21:00"]],
  "3": [["06:00", "21:00"]],
  "4": [["06:00", "21:00"]],
  "5": [["06:00", "21:00"]],
  "6": [["07:00", "18:00"]],
};

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "admin@bookly.demo").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "booklyadmin";
  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.ADMIN_PASSWORD || password === "booklyadmin")
  ) {
    throw new Error(
      "Refusing to seed: set a non-default ADMIN_PASSWORD in production.",
    );
  }
  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.message.deleteMany();
  await prisma.handoff.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.service.deleteMany();
  await prisma.staff.deleteMany();
  await prisma.business.deleteMany();
  await prisma.user.deleteMany();

  await prisma.user.create({
    data: {
      email,
      passwordHash,
      name: "Bookly Admin",
      role: "ADMIN",
    },
  });

  const salon = await prisma.business.create({
    data: {
      slug: "northshore-cuts",
      name: "Northshore Cuts",
      timezone: "Asia/Dhaka",
      description: "Neighborhood salon for cuts, color, and beard care.",
      address: "12 Harbor Lane",
      phone: "+1 555 0100",
      staff: {
        create: [
          {
            name: "Amina Rahman",
            roleTitle: "Senior Stylist",
            workingHours: weekdayNineToSix,
          },
          {
            name: "Jordan Lee",
            roleTitle: "Barber",
            workingHours: weekdayNineToSix,
          },
          {
            name: "Sofia Mendes",
            roleTitle: "Color Specialist",
            workingHours: {
              ...weekdayNineToSix,
              "6": [],
            },
          },
        ],
      },
      services: {
        create: [
          {
            name: "Haircut",
            description: "Wash, cut, and style",
            durationMin: 45,
            priceCents: 3500,
          },
          {
            name: "Beard Trim",
            description: "Shape and finish",
            durationMin: 20,
            priceCents: 1800,
          },
          {
            name: "Color Touch-up",
            description: "Root touch-up",
            durationMin: 75,
            priceCents: 8500,
          },
          {
            name: "Blowout",
            description: "Wash and blow-dry style",
            durationMin: 40,
            priceCents: 4000,
          },
        ],
      },
    },
  });

  const gym = await prisma.business.create({
    data: {
      slug: "iron-lane-fitness",
      name: "Iron Lane Fitness",
      timezone: "Asia/Dhaka",
      description:
        "Boutique gym for personal training, mobility, and recovery sessions.",
      address: "88 Iron Lane",
      phone: "+1 555 0200",
      staff: {
        create: [
          {
            name: "Chris Okonkwo",
            roleTitle: "Head Coach",
            workingHours: gymHours,
          },
          {
            name: "Maya Chen",
            roleTitle: "Strength Coach",
            workingHours: gymHours,
          },
          {
            name: "Leo Park",
            roleTitle: "Mobility Specialist",
            workingHours: {
              ...gymHours,
              "0": [],
            },
          },
        ],
      },
      services: {
        create: [
          {
            name: "Personal Training",
            description: "1:1 coaching session",
            durationMin: 60,
            priceCents: 7500,
          },
          {
            name: "Intro Assessment",
            description: "Movement screen + goal plan",
            durationMin: 45,
            priceCents: 4000,
          },
          {
            name: "Mobility Session",
            description: "Stretch and recovery work",
            durationMin: 40,
            priceCents: 4500,
          },
          {
            name: "Small Group PT",
            description: "Up to 4 athletes",
            durationMin: 50,
            priceCents: 3500,
          },
        ],
      },
    },
  });

  console.log("Seeded businesses:");
  console.log(" -", salon.slug, `(${salon.name})`);
  console.log(" -", gym.slug, `(${gym.name})`);
  console.log("Admin login:", email, "/", password);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
