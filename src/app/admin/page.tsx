import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";
import { BookingsCalendar } from "@/components/admin/BookingsCalendar";

export const dynamic = "force-dynamic";

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ biz?: string }>;
}) {
  const params = await searchParams;
  const business = await getDemoBusiness(params.biz);
  const bookings = await prisma.booking.findMany({
    where: { businessId: business.id },
    include: { service: true, staff: true },
    orderBy: { startsAt: "asc" },
    take: 200,
  });

  const payload = bookings.map((b) => ({
    id: b.id,
    startsAt: b.startsAt.toISOString(),
    endsAt: b.endsAt.toISOString(),
    status: b.status,
    customerName: b.customerName,
    customerPhone: b.customerPhone,
    serviceName: b.service.name,
    staffName: b.staff.name,
    staffId: b.staffId,
  }));

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Bookings</h1>
        <p className="text-sm text-stone-500">
          {business.name} — week/day calendar
        </p>
      </div>
      <BookingsCalendar bookings={payload} businessSlug={business.slug} />
    </div>
  );
}
