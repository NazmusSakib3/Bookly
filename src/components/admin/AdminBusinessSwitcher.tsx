"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { adminHref } from "@/lib/admin-biz";

type BizOption = {
  slug: string;
  name: string;
};

export function AdminBusinessSwitcher({
  businesses,
}: {
  businesses: BizOption[];
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const biz =
    searchParams.get("biz") ?? businesses[0]?.slug ?? "northshore-cuts";

  if (businesses.length === 0) return null;

  return (
    <label className="flex items-center gap-2">
      <span className="sr-only">Business</span>
      <select
        value={biz}
        onChange={(e) => {
          const next = e.target.value;
          const target = pathname.startsWith("/admin") ? pathname : "/admin";
          window.location.href = adminHref(target, next);
        }}
        className="max-w-[11rem] rounded-md border border-stone-300 bg-white px-2 py-1.5 text-xs font-medium text-stone-800 sm:max-w-none sm:text-sm"
      >
        {businesses.map((b) => (
          <option key={b.slug} value={b.slug}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  );
}
