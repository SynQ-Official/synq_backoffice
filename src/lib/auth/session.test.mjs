// Run with: node --test src/lib/auth/session.test.mjs
// Exercises the REAL route handlers and server-session.ts; only fetch (the SynQ API) and next/headers are stubbed.
import "./test-loader.mjs";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { jarState, resetRequest } from "./test-next-headers.mjs";

// Dynamic imports only: the loader's hooks apply to imports made after it is registered.
process.env.API_URL = "http://api.test";
const { NextRequest } = await import("next/server");
const { ACCESS_COOKIE: ACCESS, REFRESH_COOKIE: REFRESH, PENDING_COOKIE: PENDING } = await import("@/lib/auth/constants");
const authRoute = await import("@/app/api/auth/[action]/route");
const adminRoute = await import("@/app/api/admin/[...path]/route");

const PROXY_SECRET = "proxy-secret-test";
const SESSION_USER = { id: "admin-1", email: "admin@synq.test", role: "admin" };

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
/** A successful refresh or 2FA answer: a new access token and a rotated backend refresh cookie. */
function refreshed(nextToken) {
  const res = json({ success: true, data: { access_token: "access-new", user: SESSION_USER } });
  res.headers.append("set-cookie", `admin_refresh_token=${encodeURIComponent(nextToken)}; Path=/auth/admin; HttpOnly; Expires=Thu, 01 Jan 2099 00:00:00 GMT`);
  return res;
}
const withBearer = (token, ok) => (headers) =>
  headers.get("authorization") === `Bearer ${token}` ? ok() : json({ message: "Token expired" }, 401);

let calls;
let replies;

function defaultReplies() {
  return {
    "/auth/admin/refresh": () => refreshed("refresh-default-next"),
    "/auth/admin/login": () => json({ success: true, data: { requires_2fa: true, temp_token: "temp-1" } }),
    "/auth/admin/login/2fa": () => refreshed("refresh-after-2fa"),
    "/auth/admin/me": withBearer("access-new", () => json({ success: true, data: SESSION_USER })),
    "/api/v1/admin/users": withBearer("access-new", () => json({ success: true, data: [] })),
    "/api/v1/auth/forgot-password": () => json({ success: true, data: { status: "ok" } }),
  };
}

/** The SynQ API, as seen from the back office. Unknown paths fail loudly. */
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(String(input));
  const headers = new Headers(init.headers);
  calls.push({ path: url.pathname, headers });
  const reply = replies[url.pathname];
  if (!reply) throw new Error(`unexpected backend call ${url.pathname}`);
  return reply(headers);
};

beforeEach(() => {
  calls = [];
  replies = defaultReplies();
  process.env.BACKOFFICE_PROXY_SECRET = PROXY_SECRET;
  process.env.TRUSTED_PROXY_HOPS = "1";
});

afterEach(() => {
  delete process.env.BACKOFFICE_PROXY_SECRET;
  delete process.env.TRUSTED_PROXY_HOPS;
});

const params = (value) => ({ params: Promise.resolve(value) });
const authGet = (action) => authRoute.GET(new NextRequest(`http://bo.test/api/auth/${action}`), params({ action }));
const authPost = (action, body = {}) =>
  authRoute.POST(
    new NextRequest(`http://bo.test/api/auth/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    params({ action }),
  );
const adminGet = (path, headers = {}) =>
  adminRoute.GET(new NextRequest(`http://bo.test/api/admin/${path}`, { headers }), params({ path: path.split("/") }));
const refreshCalls = () => calls.filter((call) => call.path === "/auth/admin/refresh").length;
/** Lets pending promises and the request pipeline run up to their next timer or fetch. */
const flush = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
};

describe("when the API cannot renew the session", () => {
  const failures = [
    ["429", () => json({ message: "Too many requests" }, 429)],
    ["500", () => json({ message: "boom" }, 500)],
    ["503", () => json({ message: "down" }, 503)],
    ["network error", () => Promise.reject(new TypeError("fetch failed"))],
  ];

  for (const [label, reply] of failures) {
    it(`answers 503, keeps the cookies on ${label}, and renews once the API is back`, async () => {
      const token = `outage-${label.replace(/\W/g, "")}`;
      resetRequest({ cookies: { [ACCESS]: "expired", [REFRESH]: token } });
      replies["/auth/admin/refresh"] = reply;

      const renew = await authGet("me");
      assert.equal(renew.status, 503);
      assert.equal((await renew.json()).code, "SESSION_UNAVAILABLE");

      const list = await adminGet("users");
      assert.equal(list.status, 503);
      assert.equal((await list.json()).code, "SESSION_UNAVAILABLE");

      assert.deepEqual(jarState().deleted, []);
      assert.equal(jarState().cookies[REFRESH], token);

      replies["/auth/admin/refresh"] = () => refreshed(`${token}-next`);
      const back = await authGet("me");
      assert.equal(back.status, 200);
      assert.equal(jarState().cookies[ACCESS], "access-new");
      assert.equal(jarState().cookies[REFRESH], `${token}-next`);
    });
  }

  it("answers 503 on POST /api/auth/refresh without deleting the cookies", async () => {
    resetRequest({ cookies: { [REFRESH]: "outage-refresh-route" } });
    replies["/auth/admin/refresh"] = () => json({ message: "down" }, 503);
    const res = await authPost("refresh");
    assert.equal(res.status, 503);
    assert.deepEqual(jarState().deleted, []);
  });

  it("ends the session when the backend refuses the refresh token", async () => {
    resetRequest({ cookies: { [ACCESS]: "expired", [REFRESH]: "refused-token", [PENDING]: '{"kind":"2fa","token":"x"}' } });
    replies["/auth/admin/refresh"] = () => json({ message: "Invalid refresh token" }, 401);
    const res = await authGet("me");
    assert.equal(res.status, 401);
    assert.deepEqual([...new Set(jarState().deleted)].sort(), [ACCESS, PENDING, REFRESH].sort());
  });

  it("shares one refresh call between parallel requests holding the same expired token", async () => {
    resetRequest({ cookies: { [ACCESS]: "expired", [REFRESH]: "parallel-token" } });
    replies["/auth/admin/refresh"] = async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return refreshed("parallel-next");
    };
    const responses = await Promise.all([1, 2, 3, 4].map(() => adminGet("users")));
    assert.deepEqual(responses.map((res) => res.status), [200, 200, 200, 200]);
    assert.equal(refreshCalls(), 1);
  });

  it("gives up after REFRESH_WAIT_MS with the cookies kept, and a retry reuses the same refresh", { timeout: 5_000 }, async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    resetRequest({ cookies: { [ACCESS]: "expired", [REFRESH]: "slow-token" } });
    let finish;
    replies["/auth/admin/refresh"] = () =>
      new Promise((resolve) => {
        finish = () => resolve(refreshed("slow-next"));
      });

    const first = adminGet("users");
    await flush();
    t.mock.timers.tick(10_000);
    const gaveUp = await first;
    assert.equal(gaveUp.status, 503);
    assert.deepEqual(jarState().deleted, []);
    assert.equal(jarState().cookies[REFRESH], "slow-token");

    const retry = adminGet("users");
    await flush();
    finish();
    const again = await retry;
    assert.equal(again.status, 200);
    assert.equal(refreshCalls(), 1);
    assert.equal(jarState().cookies[REFRESH], "slow-next");
  });
});

describe("client IP toward the API", () => {
  const TRUSTED_IP = "198.51.100.7";
  const FORGED = "10.6.6.6";

  it("sends the trusted client IP on every auth and admin call, never a client X-Forwarded-For", async () => {
    resetRequest({ cookies: { [ACCESS]: "access-new", [REFRESH]: "ip-token" }, headers: { "x-forwarded-for": TRUSTED_IP } });
    await authPost("login", { email: "admin@synq.test", password: "pw" });
    await authPost("2fa-verify", { token: "123456" });
    await authPost("refresh");
    await authPost("forgot-password", { email: "admin@synq.test" });
    await adminGet("users", { "x-forwarded-for": FORGED });

    for (const path of ["/auth/admin/login", "/auth/admin/login/2fa", "/auth/admin/refresh", "/api/v1/auth/forgot-password", "/api/v1/admin/users"]) {
      const call = calls.find((c) => c.path === path);
      assert.ok(call, `${path} was called`);
      assert.equal(call.headers.get("x-synq-client-ip"), TRUSTED_IP, path);
      assert.equal(call.headers.get("x-synq-proxy-secret"), PROXY_SECRET, path);
      assert.equal(call.headers.has("x-forwarded-for"), false, path);
    }
  });

  it("sends no client IP header at all when the proxy secret is not configured", async () => {
    delete process.env.BACKOFFICE_PROXY_SECRET;
    resetRequest({ cookies: { [ACCESS]: "access-new", [REFRESH]: "nosecret-token" }, headers: { "x-forwarded-for": TRUSTED_IP } });
    await authPost("login", { email: "admin@synq.test", password: "pw" });
    await authPost("forgot-password", { email: "admin@synq.test" });
    await adminGet("users", { "x-forwarded-for": FORGED });

    assert.equal(calls.length, 3);
    for (const call of calls) {
      assert.equal(call.headers.has("x-synq-client-ip"), false, call.path);
      assert.equal(call.headers.has("x-synq-proxy-secret"), false, call.path);
      assert.equal(call.headers.has("x-forwarded-for"), false, call.path);
    }
  });
});
