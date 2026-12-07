/** Local/dev/test environments where fail-open demo defaults are acceptable. */
export function isRelaxedRuntime() {
  return (
    process.env.NODE_ENV === "development" ||
    process.env.NODE_ENV === "test" ||
    process.env.VITEST === "true"
  );
}

/** Only allow same-origin relative paths for post-login redirects. */
export function safeCallbackPath(raw?: string | null, fallback = "/admin") {
  if (!raw) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return fallback;
  }
  return raw;
}
