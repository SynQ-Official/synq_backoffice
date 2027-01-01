import { isIP } from "node:net";

/**
 * The real client IP for the SynQ API, sent only when the request really comes through this back office's reverse
 * proxy. The API trusts these headers only with the shared secret, so a client can never inject its own IP.
 * Pure on purpose (no next import, no path alias): tested with `node --test` (client-ip.test.mjs).
 */
export function trustedIpHeaders(
  forwardedFor: string | null,
  env: { BACKOFFICE_PROXY_SECRET?: string; TRUSTED_PROXY_HOPS?: string },
): Record<string, string> {
  const secret = env.BACKOFFICE_PROXY_SECRET?.trim();
  const hops = validHops(env.TRUSTED_PROXY_HOPS);
  if (!secret || !hops) return {};

  // Each trusted proxy appends the address it received. Entries further left were written by the client: ignore them.
  const entries = (forwardedFor ?? "").split(",").map((entry) => entry.trim());
  if (entries.length < hops) return {};
  const ip = plainIp(entries[entries.length - hops]);
  return ip ? { "X-Synq-Client-Ip": ip, "X-Synq-Proxy-Secret": secret } : {};
}

/** What is wrong with the proxy settings, in one sentence naming the variable to fix; null when they are fine. Never the secret's value. */
export function clientIpConfigProblem(env: {
  NODE_ENV?: string;
  BACKOFFICE_PROXY_SECRET?: string;
  TRUSTED_PROXY_HOPS?: string;
}): string | null {
  if (!env.BACKOFFICE_PROXY_SECRET?.trim()) {
    return env.NODE_ENV === "production"
      ? "BACKOFFICE_PROXY_SECRET is not set: the API cannot tell this back office's client IPs from forged ones, so administrators will all appear as one address."
      : null;
  }
  return validHops(env.TRUSTED_PROXY_HOPS)
    ? null
    : "TRUSTED_PROXY_HOPS must be a whole number of 1 or more (the number of reverse proxies in front of the back office): without it, no client IP is sent.";
}

/** The number of trusted proxies, when it is a whole number of 1 or more. */
function validHops(value: string | undefined): number | undefined {
  const hops = Number(value);
  return Number.isInteger(hops) && hops >= 1 ? hops : undefined;
}

/** The bare address of "1.2.3.4", "1.2.3.4:5678", "[::1]:5678" or "::1"; undefined for anything else. */
function plainIp(raw: string): string | undefined {
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(raw);
  const host = bracketed ? bracketed[1] : /^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(raw) ? raw.slice(0, raw.lastIndexOf(":")) : raw;
  return isIP(host) ? host : undefined;
}
