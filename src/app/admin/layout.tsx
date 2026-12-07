import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { AdminNav } from "@/components/admin/AdminNav";
import { getDemoBusiness, listDemoBusinesses } from "@/lib/business";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  // Login page renders without the chrome
  if (!session?.user) {
    return children;
  }

  const headerList = await headers();
  const bizParam = headerList.get("x-bookly-biz");

  const [businesses, business] = await Promise.all([
    listDemoBusinesses(),
    getDemoBusiness(bizParam),
  ]);

  const options = businesses.map((b) => ({
    slug: b.slug,
    name: b.name,
  }));

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <AdminNav
        email={session.user.email}
        businesses={options}
        biz={business.slug}
      />
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}
