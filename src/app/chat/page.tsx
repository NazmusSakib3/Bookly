import Link from "next/link";
import { ChatClient } from "@/components/chat/ChatClient";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getDemoBusiness, listDemoBusinesses } from "@/lib/business";

export const dynamic = "force-dynamic";

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ biz?: string }>;
}) {
  const params = await searchParams;
  const business = await getDemoBusiness(params.biz);
  const businesses = await listDemoBusinesses();
  const hint = business.slug.includes("fitness")
    ? "Ask about personal training, mobility, or book an intro assessment."
    : "Ask about haircuts, prices, or book with Amina.";

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-[var(--background)] text-[var(--foreground)] sm:h-auto sm:min-h-dvh sm:overflow-visible sm:px-4 sm:py-6">
      <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-4 py-3 text-sm text-[var(--nav)] sm:mb-4 sm:px-0 sm:py-0">
        <Link href="/" className="hover:opacity-100">
          ← Bookly
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle className="border-[var(--card-border)] text-[var(--foreground)] hover:bg-[var(--surface)]" />
          <Link
            href={`/admin?biz=${encodeURIComponent(business.slug)}`}
            className="hidden hover:opacity-100 sm:inline"
          >
            Staff admin
          </Link>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-md shrink-0 gap-2 overflow-x-auto px-4 pb-2 sm:mb-3 sm:px-0">
        {businesses.map((biz) => {
          const active = biz.slug === business.slug;
          return (
            <Link
              key={biz.id}
              href={`/chat?biz=${biz.slug}`}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border border-[var(--card-border)] text-[var(--muted)] hover:bg-[var(--surface)]"
              }`}
            >
              {biz.name}
            </Link>
          );
        })}
      </div>

      <div className="mx-auto min-h-0 w-full max-w-md flex-1 sm:min-h-[min(720px,calc(100dvh-5.5rem))]">
        <ChatClient
          businessName={business.name}
          businessSlug={business.slug}
          hint={hint}
        />
      </div>
    </main>
  );
}
