import type { NextConfig } from "next";
import { REALTIME_ORIGIN } from "./src/lib/live-events";

const isProd = process.env.NODE_ENV === "production";

/** The socket.io channel: the API origin over http(s) for polling and its ws(s) form for the websocket upgrade. */
const realtimeConnect = `${REALTIME_ORIGIN} ${REALTIME_ORIGIN.replace(/^http/, "ws")}`;

/**
 * Content-Security-Policy. Next's own bootstrap is inline, so `script-src` keeps 'unsafe-inline' (a per-request nonce
 * would force every page to render dynamically); it still refuses scripts from any other origin. Every API call goes
 * through the server-side BFF (src/app/api/auth, src/lib/auth); the only other origin the browser connects to is the realtime socket.
 * 'unsafe-eval' is development only.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${realtimeConnect}`,
  "media-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(), payment=()" },
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
