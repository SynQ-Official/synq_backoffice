import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE, SIGNIN_PATH } from "@/lib/auth/constants";

/** A form sent by GET before hydration leaves the password in the address: such a key never reaches a page. */
const SECRET_PARAM = /^(?:password|passwd|pwd|confirmPassword|newPassword|currentPassword|otp)$/i;
/** On these pages only the keys they really read survive. */
const CREDENTIAL_PAGE = /\/(?:signin|forgot-password|reset-password|unlock)\/?$/;
const KEPT_PARAMS = ["next", "redirect", "reason", "role", "from", "lang", "token", "notice"];
const SIGN_IN_PAGE = /\/signin\/?$/;

function withoutCredentials(request: NextRequest) {
  const url = new URL(request.url);
  const keys = [...url.searchParams.keys()];
  const signIn = SIGN_IN_PAGE.test(url.pathname);
  if (!keys.some((key) => SECRET_PARAM.test(key) || (signIn && key === "code"))) return null;
  const strict = CREDENTIAL_PAGE.test(url.pathname);
  for (const key of keys) {
    if (strict ? !KEPT_PARAMS.includes(key) : SECRET_PARAM.test(key) || key === "email") url.searchParams.delete(key);
  }
  return NextResponse.redirect(url, { status: 303, headers: { "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" } });
}

/**
 * Optimistic route protection: /admin/* requires an admin session cookie.
 * The session is verified by the backend on every call (/auth/admin/me and
 * each /api/v1/admin request); this only avoids rendering the shell for
 * visitors who are clearly signed out.
 */
export function proxy(request: NextRequest) {
  const stripped = withoutCredentials(request);
  if (stripped) return stripped;
  const hasSession = request.cookies.has(ACCESS_COOKIE) || request.cookies.has(REFRESH_COOKIE);
  if (hasSession) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = SIGNIN_PATH;
  url.search = "";
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next !== "/admin") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/admin/:path*",
    // Any page, but only when its query carries a credential (see withoutCredentials).
    { source: "/:path*", has: [{ type: "query", key: "password" }] },
    { source: "/:path*", has: [{ type: "query", key: "passwd" }] },
    { source: "/:path*", has: [{ type: "query", key: "pwd" }] },
    { source: "/:path*", has: [{ type: "query", key: "confirmPassword" }] },
    { source: "/:path*", has: [{ type: "query", key: "newPassword" }] },
    { source: "/:path*", has: [{ type: "query", key: "currentPassword" }] },
    { source: "/:path*", has: [{ type: "query", key: "otp" }] },
    { source: "/auth/admin/signin", has: [{ type: "query", key: "code" }] },
    { source: "/signin", has: [{ type: "query", key: "code" }] },
  ],
};
