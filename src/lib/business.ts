import { prisma } from "@/lib/db/prisma";

export async function getDemoBusiness() {
  const business = await prisma.business.findFirst({
    orderBy: { createdAt: "asc" },
  });
  if (!business) {
    throw new Error("No business seeded. Run: npm run db:seed");
  }
  return business;
}
