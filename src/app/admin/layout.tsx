import { auth } from "@/lib/auth";
import { AdminNav } from "@/components/admin/AdminNav";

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

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <AdminNav email={session.user.email} />
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}
