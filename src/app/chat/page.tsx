import Link from "next/link";
import { ChatClient } from "@/components/chat/ChatClient";
import { getDemoBusiness } from "@/lib/business";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const business = await getDemoBusiness();

  return (
    <main className="min-h-screen bg-[#07110d] px-4 py-8 text-white">
      <div className="mx-auto mb-6 flex max-w-md items-center justify-between text-sm text-white/70">
        <Link href="/" className="hover:text-white">
          ← Bookly
        </Link>
        <Link href="/admin" className="hover:text-white">
          Staff admin
        </Link>
      </div>
      <ChatClient businessName={business.name} />
    </main>
  );
}
