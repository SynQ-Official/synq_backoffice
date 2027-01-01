/**
 * Runs once when the back-office server starts: warns about a proxy setting that would silently drop client IPs.
 * The check lives in a dynamic import so the edge runtime never loads node:net.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { clientIpConfigProblem } = await import("@/lib/auth/client-ip");
  const problem = clientIpConfigProblem({
    NODE_ENV: process.env.NODE_ENV,
    BACKOFFICE_PROXY_SECRET: process.env.BACKOFFICE_PROXY_SECRET,
    TRUSTED_PROXY_HOPS: process.env.TRUSTED_PROXY_HOPS,
  });
  if (problem) console.warn(`[backoffice] ${problem}`);
}
