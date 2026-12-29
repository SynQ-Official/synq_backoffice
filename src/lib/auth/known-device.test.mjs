// Run with: node --test src/lib/auth/known-device.test.mjs
import "./test-loader.mjs";
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { jarState, resetRequest } from "./test-next-headers.mjs";

process.env.API_URL = "http://api.test";
const { NextRequest } = await import("next/server");
const { DEVICE_COOKIE } = await import("@/lib/auth/constants");
const authRoute = await import("@/app/api/auth/[action]/route");

let sent;
let reply;
globalThis.fetch = async (_input, init = {}) => {
  sent.push(JSON.parse(init.body));
  return reply();
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const post = async (action, body) => {
  const res = await authRoute.POST(
    new NextRequest(`http://bo.test/api/auth/${action}`, { method: "POST", body: JSON.stringify(body) }),
    { params: Promise.resolve({ action }) },
  );
  return { status: res.status, body: await res.json() };
};
const credentials = { email: "admin@synq.test", password: "pw" };
const token = "x".repeat(43);

beforeEach(() => {
  sent = [];
  resetRequest();
});

it("keeps the device token in a cookie, sends it on the next sign-in and never returns it", async () => {
  reply = () => json({ success: true, data: { requires_2fa: true, temp_token: "t", device_token: "device-1" } });
  assert.deepEqual((await post("login", credentials)).body, { status: "requires_2fa" });
  assert.equal(jarState().cookies[DEVICE_COOKIE], "device-1");
  await post("login", credentials);
  assert.equal(sent[1].device_token, "device-1");

  reply = () => json({ success: true, data: { access_token: "a", user: { id: "1" }, device_token: "device-2" } });
  assert.deepEqual((await post("login", credentials)).body, { status: "authenticated", user: { id: "1" } });
  assert.equal(jarState().cookies[DEVICE_COOKIE], "device-2");
});

it("says what to do when the account is locked, forgotten password included", async () => {
  reply = () => json({ code: "ACCOUNT_LOCKED", message: "Locked, see your e-mail." }, 429);
  const { status, body } = await post("login", credentials);
  assert.deepEqual([status, body.code], [429, "ACCOUNT_LOCKED"]);
  assert.match(body.message, /we sent a link.*Forgot your password/);
});

it("maps the unlock answers", async () => {
  reply = () => json({ success: true, data: { unlocked: true, device_token: "device-3" } });
  assert.deepEqual(await post("unlock", { token }), { status: 200, body: { status: "ok" } });
  assert.equal(jarState().cookies[DEVICE_COOKIE], "device-3");

  reply = () => json({ message: "This unlock link is invalid or has expired." }, 400);
  const refused = await post("unlock", { token });
  assert.equal(refused.body.code, "invalid_link");
  assert.deepEqual(sent[1], { token, device_token: "device-3", audience: "backoffice" });
});
