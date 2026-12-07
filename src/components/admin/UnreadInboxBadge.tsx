"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { adminHref } from "@/lib/admin-biz";

export function UnreadInboxBadge({
  businessSlug,
}: {
  businessSlug: string;
}) {
  const [openCount, setOpenCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(
          `/api/admin/inbox?summary=1&businessSlug=${encodeURIComponent(businessSlug)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          setOpenCount(typeof data.openCount === "number" ? data.openCount : 0);
        }
      } catch {
        // ignore
      }
    }

    load();
    const timer = window.setInterval(load, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [businessSlug]);

  return (
    <Link
      href={adminHref("/admin/inbox", businessSlug)}
      className="relative hover:text-stone-900"
    >
      Inbox
      {openCount > 0 && (
        <span className="ml-1 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
          {openCount > 99 ? "99+" : openCount}
        </span>
      )}
    </Link>
  );
}
