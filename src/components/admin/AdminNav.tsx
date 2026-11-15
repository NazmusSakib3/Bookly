import Link from "next/link";
import { signOut } from "@/lib/auth";

export function AdminNav({ email }: { email?: string | null }) {
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/admin" className="font-semibold tracking-tight text-stone-900">
            Bookly Admin
          </Link>
          <nav className="flex gap-4 text-sm text-stone-600">
            <Link href="/admin" className="hover:text-stone-900">
              Bookings
            </Link>
            <Link href="/admin/inbox" className="hover:text-stone-900">
              Inbox
            </Link>
            <Link href="/admin/services" className="hover:text-stone-900">
              Services
            </Link>
            <Link href="/chat" className="hover:text-stone-900">
              Demo chat
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm text-stone-500">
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
