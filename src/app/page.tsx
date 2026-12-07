import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { listDemoBusinesses } from "@/lib/business";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const businesses = await listDemoBusinesses();

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: "var(--hero-grad)" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.06] dark:opacity-[0.07]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23000000' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")",
        }}
      />

      <div className="relative mx-auto flex min-h-dvh max-w-5xl flex-col px-5 pb-16 pt-6 sm:px-6 sm:pt-8">
        <nav className="animate-fade-up flex items-center justify-between gap-3">
          <p className="font-[family-name:var(--font-display)] text-lg tracking-tight">
            Bookly
          </p>
          <div className="flex items-center gap-3 text-sm text-[var(--nav)]">
            <ThemeToggle className="border-[var(--card-border)] text-[var(--foreground)] hover:bg-[var(--surface)]" />
            <Link href="/admin" className="hidden hover:opacity-100 sm:inline">
              Admin
            </Link>
            <Link href="/chat" className="hover:opacity-100">
              Demo
            </Link>
          </div>
        </nav>

        <section className="mt-14 flex flex-1 flex-col justify-center gap-10 sm:mt-20 md:mt-24">
          <div className="animate-fade-up max-w-2xl" style={{ animationDelay: "60ms" }}>
            <p className="font-[family-name:var(--font-display)] text-5xl leading-[1.05] tracking-tight sm:text-6xl md:text-7xl">
              Bookly
            </p>
            <h1 className="mt-5 max-w-xl text-xl font-medium leading-snug text-[var(--muted)] sm:text-2xl">
              AI booking agent for local businesses — chat in, appointment out.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[var(--muted)]">
              Tool-calling agent, Postgres calendar with conflict prevention,
              staff handoff inbox, and a channel-agnostic messaging layer (web
              now, WhatsApp via Twilio).
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/chat?biz=northshore-cuts"
                className="rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--accent-fg)] transition hover:opacity-90"
              >
                Try the salon
              </Link>
              <Link
                href="/chat?biz=iron-lane-fitness"
                className="rounded-full border border-[var(--card-border)] px-6 py-3 text-sm font-medium transition hover:bg-[var(--surface)]"
              >
                Try the gym
              </Link>
            </div>
          </div>

          <div
            className="animate-fade-up grid gap-3 sm:grid-cols-2"
            style={{ animationDelay: "120ms" }}
          >
            {businesses.map((biz) => (
              <Link
                key={biz.id}
                href={`/chat?biz=${biz.slug}`}
                className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-5 transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                  {biz.slug.includes("fitness") ? "Gym" : "Salon"}
                </p>
                <h2 className="mt-2 font-[family-name:var(--font-display)] text-2xl tracking-tight">
                  {biz.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  {biz.description}
                </p>
                <p className="mt-4 text-xs text-[var(--muted)]">
                  {biz._count.services} services · {biz._count.staff} staff · Open
                  chat →
                </p>
              </Link>
            ))}
          </div>

          <div
            className="animate-fade-up grid gap-4 border-t border-[var(--card-border)] pt-10 sm:grid-cols-3"
            style={{ animationDelay: "180ms" }}
          >
            {[
              {
                title: "Agent + tools",
                body: "Lists services, checks real slots, books/cancels/reschedules — never invents availability.",
              },
              {
                title: "Ops-ready core",
                body: "Staff calendar, human handoff inbox, and conversation audit trail.",
              },
              {
                title: "Channel adapter",
                body: "Web chat today. Twilio WhatsApp plugs in without rewriting the agent.",
              },
            ].map((item) => (
              <article key={item.title} className="space-y-2">
                <h2 className="text-sm font-semibold text-[var(--accent)]">
                  {item.title}
                </h2>
                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  {item.body}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
