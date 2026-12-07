/** Preserve admin routes when switching demo tenants via `?biz=`. */
export function adminHref(path: string, biz?: string | null) {
  const base = path.startsWith("/") ? path : `/${path}`;
  if (!biz) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}biz=${encodeURIComponent(biz)}`;
}
