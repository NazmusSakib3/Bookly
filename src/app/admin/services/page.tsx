import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";
import { ServicesStaffManager } from "@/components/admin/ServicesStaffManager";
import type { WorkingHours } from "@/lib/booking/types";

export const dynamic = "force-dynamic";

export default async function AdminServicesPage() {
  const business = await getDemoBusiness();
  const [services, staff] = await Promise.all([
    prisma.service.findMany({
      where: { businessId: business.id },
      orderBy: [{ active: "desc" }, { name: "asc" }],
    }),
    prisma.staff.findMany({
      where: { businessId: business.id },
      orderBy: [{ active: "desc" }, { name: "asc" }],
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Services & staff</h1>
        <p className="text-sm text-stone-500">
          Edit the catalog the booking agent uses for availability and pricing
        </p>
      </div>
      <ServicesStaffManager
        services={services}
        staff={staff.map((s) => ({
          ...s,
          workingHours: s.workingHours as WorkingHours,
        }))}
      />
    </div>
  );
}
