import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const bookings = await prisma.booking.findMany({
  take: 5,
  orderBy: { createdAt: "desc" },
  select: {
    status: true,
    customerName: true,
    startsAt: true,
    service: { select: { name: true } },
  },
});

const handoffs = await prisma.handoff.findMany({
  take: 5,
  orderBy: { createdAt: "desc" },
  select: { status: true, reason: true },
});

const conversations = await prisma.conversation.count();
const messages = await prisma.message.count();
const services = await prisma.service.count();
const staff = await prisma.staff.count();

console.log(
  JSON.stringify(
    {
      counts: { conversations, messages, services, staff, bookings: bookings.length, handoffs: handoffs.length },
      recentBookings: bookings,
      recentHandoffs: handoffs,
    },
    null,
    2,
  ),
);

await prisma.$disconnect();
