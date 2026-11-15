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

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "admin@bookly.demo").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "booklyadmin";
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
      name: "Salon Admin",
      role: "ADMIN",
    },
  });

  const business = await prisma.business.create({
    data: {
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

  console.log("Seeded business:", business.name);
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
