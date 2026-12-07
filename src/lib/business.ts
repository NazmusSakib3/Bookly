import { prisma } from "@/lib/db/prisma";

export async function listDemoBusinesses() {
  return prisma.business.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      address: true,
      phone: true,
      _count: { select: { services: true, staff: true } },
    },
  });
}

export async function getDemoBusiness(slug?: string | null) {
  if (slug?.trim()) {
    const bySlug = await prisma.business.findUnique({
      where: { slug: slug.trim() },
    });
    if (bySlug) return bySlug;
  }

  const business = await prisma.business.findFirst({
    orderBy: { createdAt: "asc" },
  });
  if (!business) {
    throw new Error("No business seeded. Run: npm run db:seed");
  }
  return business;
}
