import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/lib/auth";
import { safeCallbackPath } from "@/lib/security/env";
import { rateLimit } from "@/lib/security/rate-limit";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const params = await searchParams;
  const callbackUrl = safeCallbackPath(params.callbackUrl);

  async function login(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const limited = rateLimit({
      key: `login:${email || "unknown"}`,
      limit: 10,
      windowMs: 15 * 60_000,
    });
    if (!limited.ok) {
      redirect("/admin/login?error=CredentialsSignin");
    }

    try {
      await signIn("credentials", {
        email,
        password: String(formData.get("password") ?? ""),
        redirectTo: safeCallbackPath(
          String(formData.get("callbackUrl") || callbackUrl),
        ),
      });
    } catch (error) {
      if (error instanceof AuthError) {
        redirect("/admin/login?error=CredentialsSignin");
      }
      throw error;
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-100 px-4">
      <form
        action={login}
        className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
      >
        <h1 className="text-xl font-semibold text-stone-900">Staff login</h1>
        <p className="mt-1 text-sm text-stone-500">
          Local demo defaults are in README — not prefilled here.
        </p>
        {params.error && (
          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            Invalid email or password
          </p>
        )}
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <label className="mt-5 block text-sm text-stone-700">
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="username"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-stone-500"
          />
        </label>
        <label className="mt-3 block text-sm text-stone-700">
          Password
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-stone-500"
          />
        </label>
        <button
          type="submit"
          className="mt-5 w-full rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800"
        >
          Sign in
        </button>
      </form>
    </main>
  );
}
