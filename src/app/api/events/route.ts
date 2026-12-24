import { NextResponse, type NextRequest } from "next/server";
import { API_BASE, clientIpHeaders, withAdminToken } from "@/lib/auth/server-session";

/** Same-origin live stream: relays {API}/api/v1/events with the admin token from the httpOnly cookie. */

export const dynamic = "force-dynamic";

const SSE_HEADERS = { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" };

export async function GET(req: NextRequest) {
  const lastEventId = req.headers.get("last-event-id");
  const clientHeaders = await clientIpHeaders();
  let res: Response | null;
  try {
    res = await withAdminToken((token) =>
      fetch(`${API_BASE}/api/v1/events`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "text/event-stream",
          ...(lastEventId ? { "Last-Event-ID": lastEventId } : {}),
          ...clientHeaders,
        },
        cache: "no-store",
        // Closing the browser tab closes the upstream stream too.
        signal: req.signal,
      }),
    );
  } catch {
    return new NextResponse(null, { status: 502 });
  }
  if (!res) return new NextResponse(null, { status: 401 });
  if (!res.ok || !res.body) return new NextResponse(null, { status: res.status });
  return new NextResponse(res.body, { headers: SSE_HEADERS });
}
