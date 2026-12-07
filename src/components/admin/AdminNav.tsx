import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/lib/auth";
import { AdminBusinessSwitcher } from "@/components/admin/AdminBusinessSwitcher";
import { UnreadInboxBadge } from "@/components/admin/UnreadInboxBadge";
import { adminHref } from "@/lib/admin-biz";

type BizOption = {
  slug: string;
  name: string;
};

export function AdminNav({
  email,
  businesses,
  biz,
}: {
  email?: string | null;
  businesses: BizOption[];
  biz: string;
}) {
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <Link
            href={adminHref("/admin", biz)}
            className="font-semibold tracking-tight text-stone-900"
          >
            Bookly Admin
          </Link>
          <nav className="flex flex-wrap items-center gap-3 text-sm text-stone-600 sm:gap-4">
            <Link
              href={adminHref("/admin", biz)}
              className="hover:text-stone-900"
            >
              Bookings
            </Link>
            <Suspense fallback={<span>Inbox</span>}>
              <UnreadInboxBadge businessSlug={biz} />
            </Suspense>
            <Link
              href={adminHref("/admin/services", biz)}
              className="hover:text-stone-900"
            >
              Services
            </Link>
            <Link
              href={`/chat?biz=${encodeURIComponent(biz)}`}
              className="hover:text-stone-900"
            >
              Demo chat
            </Link>
          </nav>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm text-stone-500">
          <Suspense fallback={null}>
            <AdminBusinessSwitcher businesses={businesses} />
          </Suspense>
          <span className="hidden sm:inline">{email}</span>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/admin/login" });
            }}
          >
            <button
              type="submit"
              className="rounded-md border border-stone-300 px-3 py-1.5 text-stone-700 hover:bg-stone-50"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
