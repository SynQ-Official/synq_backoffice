import { NextResponse } from "next/server";
import { API_BASE, clientIpHeaders, errorMessage, readJson, unwrap, withAdminToken } from "@/lib/auth/server-session";

/**
 * Same-origin: exchanges the admin token (httpOnly cookie) for a single-use socket.io ticket (valid 30 s).
 * The browser opens the realtime socket with the ticket, so the token never reaches client code.
 */

export const dynamic = "force-dynamic";

export async function POST() {
  const clientHeaders = await clientIpHeaders();
  let res: Response | null;
  try {
    res = await withAdminToken((token) =>
      fetch(`${API_BASE}/api/v1/realtime/ticket`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, ...clientHeaders },
        cache: "no-store",
      }),
    );
  } catch {
    console.error(`Cannot reach the SynQ API at ${API_BASE}.`);
    return NextResponse.json({ success: false, statusCode: 502, message: "The SynQ service cannot be reached right now. Try again in a moment." }, { status: 502 });
  }
  if (!res) {
    return NextResponse.json({ success: false, statusCode: 401, message: "Your session expired. Please sign in again." }, { status: 401 });
  }
  const payload = await readJson(res);
  if (!res.ok) {
    return NextResponse.json(
      { success: false, statusCode: res.status, message: errorMessage(payload, "The live channel is unavailable.") },
      { status: res.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  const ticket = unwrap<{ ticket?: unknown } | null>(payload)?.ticket;
  if (typeof ticket !== "string" || !ticket) {
    return NextResponse.json({ success: false, statusCode: 502, message: "The API returned no live ticket." }, { status: 502 });
  }
  return NextResponse.json({ ticket }, { headers: { "Cache-Control": "no-store" } });
}
