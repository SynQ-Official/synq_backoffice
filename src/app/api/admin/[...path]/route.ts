import { NextResponse, type NextRequest } from "next/server";
import { API_BASE, SessionUnavailableError, clientIpHeaders, withAdminToken } from "@/lib/auth/server-session";

/**
 * Same-origin proxy: /api/admin/<path> → {API}/api/v1/admin/<path>.
 * Attaches the admin Bearer token from the httpOnly cookie, refreshes once on
 * 401, and streams the backend response (JSON envelopes and CSV exports) back
 * unchanged. Authorization stays entirely on the backend.
 */

const NO_STORE = { "Cache-Control": "no-store" };

type Params = { params: Promise<{ path: string[] }> };

// content-length / content-encoding are deliberately NOT forwarded: fetch() transparently
// decompresses gzip/br bodies, so the upstream (compressed) length would truncate the JSON.
const FORWARDED_RESPONSE_HEADERS = ["content-type", "content-disposition"];

async function proxy(req: NextRequest, { params }: Params) {
  const { path } = await params;
  // Role isolation: never let a crafted segment ("..", "%2e%2e") climb out of /api/v1/admin.
  if (path.some((segment) => segment === "" || segment === "." || segment === ".." || /[\\/]/.test(segment))) {
    return NextResponse.json({ success: false, statusCode: 400, message: "Invalid admin API path." }, { status: 400, headers: NO_STORE });
  }
  const target = `${API_BASE}/api/v1/admin/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
  const hasBody = !["GET", "HEAD"].includes(req.method);
  const body = hasBody ? await req.text() : undefined;

  const userAgent = req.headers.get("user-agent");
  // The client IP comes only from the back office's own proxy headers, never from the request (see client-ip.ts).
  const clientHeaders = await clientIpHeaders();

  let res: Response | null;
  try {
    res = await withAdminToken((token) =>
      fetch(target, {
        method: req.method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(hasBody ? { "Content-Type": req.headers.get("content-type") || "application/json" } : {}),
          ...clientHeaders,
          ...(userAgent ? { "User-Agent": userAgent } : {}),
        },
        body: body || undefined,
        cache: "no-store",
      }),
    );
  } catch (error) {
    if (error instanceof SessionUnavailableError) {
      return NextResponse.json(
        { success: false, statusCode: 503, message: error.message, code: "SESSION_UNAVAILABLE" },
        { status: 503, headers: NO_STORE },
      );
    }
    console.error(`Cannot reach the SynQ API at ${API_BASE}.`);
    return NextResponse.json(
      { success: false, statusCode: 502, message: "The SynQ service cannot be reached right now. Try again in a moment." },
      { status: 502, headers: NO_STORE },
    );
  }

  if (!res) {
    return NextResponse.json(
      { success: false, statusCode: 401, message: "Your session expired. Please sign in again." },
      { status: 401, headers: NO_STORE },
    );
  }

  const headers = new Headers(NO_STORE);
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  const bodyless = res.status === 204 || res.status === 304;
  return new NextResponse(bodyless ? null : res.body, { status: res.status, headers });
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
