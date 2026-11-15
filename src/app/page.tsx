import Link from "next/link";

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07110d] text-[#e8f2ec]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-80"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 20% 10%, rgba(0,168,132,0.25), transparent 55%), radial-gradient(ellipse 60% 40% at 90% 20%, rgba(212,163,115,0.18), transparent 50%), linear-gradient(180deg, #07110d 0%, #0c1a14 100%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")",
        }}
      />

      <div className="relative mx-auto flex min-h-screen max-w-5xl flex-col px-6 pb-16 pt-8">
        <nav className="flex items-center justify-between">
          <p className="font-[family-name:var(--font-display)] text-lg tracking-tight text-[#f3faf6]">
            Bookly
          </p>
          <div className="flex gap-4 text-sm text-white/70">
            <Link href="/admin" className="hover:text-white">
              Admin
            </Link>
            <Link href="/chat" className="hover:text-white">
              Demo
            </Link>
          </div>
        </nav>

        <section className="mt-20 flex flex-1 flex-col justify-center gap-10 md:mt-28">
          <div className="max-w-2xl">
            <p className="font-[family-name:var(--font-display)] text-5xl leading-[1.05] tracking-tight text-[#f3faf6] sm:text-6xl md:text-7xl">
              Bookly
            </p>
            <h1 className="mt-5 max-w-xl text-xl font-medium leading-snug text-[#c5d9ce] sm:text-2xl">
              AI booking agent for local businesses — chat in, appointment out.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/55">
              Tool-calling agent, Postgres calendar with conflict prevention,
              staff handoff inbox, and a channel-agnostic messaging layer (web
              chat now, WhatsApp-ready adapter later).
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/chat"
                className="rounded-full bg-[#00a884] px-6 py-3 text-sm font-semibold text-[#04140f] transition hover:bg-[#12b892]"
              >
                Try the demo chat
              </Link>
              <Link
                href="/admin/login"
                className="rounded-full border border-white/20 px-6 py-3 text-sm font-medium text-white/90 transition hover:border-white/40"
              >
                Staff dashboard
              </Link>
            </div>
          </div>

          <div className="grid gap-4 border-t border-white/10 pt-10 sm:grid-cols-3">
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
                body: "Web chat today. WhatsApp Cloud API plugs in without rewriting the agent.",
              },
            ].map((item) => (
              <article key={item.title} className="space-y-2">
                <h2 className="text-sm font-semibold text-[#d4a373]">{item.title}</h2>
                <p className="text-sm leading-relaxed text-white/55">{item.body}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
