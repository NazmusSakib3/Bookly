import { format } from "date-fns";
import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";

export default async function AdminBookingsPage() {
  const business = await getDemoBusiness();
  const bookings = await prisma.booking.findMany({
    where: { businessId: business.id },
    include: { service: true, staff: true },
    orderBy: { startsAt: "asc" },
    take: 100,
  });

  return (
    <div>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Bookings</h1>
          <p className="text-sm text-stone-500">{business.name} calendar</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3 font-medium">Service</th>
              <th className="px-4 py-3 font-medium">Staff</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {bookings.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-stone-400">
                  No bookings yet — try the demo chat.
                </td>
              </tr>
            )}
            {bookings.map((b) => (
              <tr key={b.id} className="border-t border-stone-100">
                <td className="px-4 py-3 whitespace-nowrap">
                  {format(b.startsAt, "EEE MMM d, HH:mm")}
                  <span className="block text-xs text-stone-400">
                    → {format(b.endsAt, "HH:mm")}
                  </span>
                </td>
                <td className="px-4 py-3">{b.service.name}</td>
                <td className="px-4 py-3">{b.staff.name}</td>
                <td className="px-4 py-3">
                  {b.customerName}
                  <span className="block text-xs text-stone-400">
                    {b.customerPhone}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700">
                    {b.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
