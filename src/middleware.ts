import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";
import { NextResponse } from "next/server";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const isLoggedIn = !!req.auth;
  const path = req.nextUrl.pathname;
  const isLogin = path.startsWith("/admin/login");
  const isAdmin = path.startsWith("/admin");

  if (isAdmin && !isLogin && !isLoggedIn) {
    const url = new URL("/admin/login", req.nextUrl.origin);
    url.searchParams.set("callbackUrl", path + req.nextUrl.search);
    return NextResponse.redirect(url);
  }

  if (isLogin && isLoggedIn) {
    const biz = req.nextUrl.searchParams.get("biz");
    const dest = new URL("/admin", req.nextUrl.origin);
    if (biz) dest.searchParams.set("biz", biz);
    return NextResponse.redirect(dest);
  }

  const requestHeaders = new Headers(req.headers);
  const biz = req.nextUrl.searchParams.get("biz");
  if (biz) {
    requestHeaders.set("x-bookly-biz", biz);
  }

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
});

export const config = {
  matcher: ["/admin/:path*"],
};
