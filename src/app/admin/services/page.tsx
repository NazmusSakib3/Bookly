import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";

export default async function AdminServicesPage() {
  const business = await getDemoBusiness();
  const [services, staff] = await Promise.all([
    prisma.service.findMany({
      where: { businessId: business.id },
      orderBy: { name: "asc" },
    }),
    prisma.staff.findMany({
      where: { businessId: business.id },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Services & staff</h1>
        <p className="text-sm text-stone-500">Seeded salon catalog for the demo agent</p>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">
          Services
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {services.map((s) => (
            <article
              key={s.id}
              className="rounded-xl border border-stone-200 bg-white p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-medium">{s.name}</h3>
                <span className="text-sm text-stone-600">
                  ${(s.priceCents / 100).toFixed(2)}
                </span>
              </div>
              <p className="mt-1 text-sm text-stone-500">{s.description}</p>
              <p className="mt-2 text-xs text-stone-400">{s.durationMin} minutes</p>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">
          Staff
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {staff.map((s) => (
            <article
              key={s.id}
              className="rounded-xl border border-stone-200 bg-white p-4"
            >
              <h3 className="font-medium">{s.name}</h3>
              <p className="text-sm text-stone-500">{s.roleTitle}</p>
              <p className="mt-2 text-xs text-stone-400">
                {s.active ? "Active" : "Inactive"}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
