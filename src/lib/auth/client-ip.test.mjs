// Run with: node --test src/lib/auth/client-ip.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clientIpConfigProblem, trustedIpHeaders } from "./client-ip.ts";

const env = { BACKOFFICE_PROXY_SECRET: "s3cret", TRUSTED_PROXY_HOPS: "1" };
const sent = (ip) => ({ "X-Synq-Client-Ip": ip, "X-Synq-Proxy-Secret": "s3cret" });

describe("trustedIpHeaders", () => {
  it("takes the entry added by the one trusted proxy, which is the last one", () => {
    assert.deepEqual(trustedIpHeaders("203.0.113.9", env), sent("203.0.113.9"));
  });

  it("ignores the entries a client wrote on its left", () => {
    assert.deepEqual(trustedIpHeaders("10.6.6.6, 198.51.100.7", env), sent("198.51.100.7"));
  });

  it("with two proxies, takes the second entry from the end", () => {
    const twoHops = { ...env, TRUSTED_PROXY_HOPS: "2" };
    assert.deepEqual(trustedIpHeaders("10.6.6.6, 198.51.100.7, 10.0.0.2", twoHops), sent("198.51.100.7"));
  });

  it("refuses when there are fewer entries than hops, or no header", () => {
    assert.deepEqual(trustedIpHeaders("198.51.100.7", { ...env, TRUSTED_PROXY_HOPS: "2" }), {});
    assert.deepEqual(trustedIpHeaders(null, env), {});
  });

  for (const hops of ["0", "", "abc", "1.5", "-1", undefined]) {
    it(`refuses TRUSTED_PROXY_HOPS=${JSON.stringify(hops)}`, () => {
      assert.deepEqual(trustedIpHeaders("203.0.113.9", { ...env, TRUSTED_PROXY_HOPS: hops }), {});
    });
  }

  it("sends nothing without a secret", () => {
    assert.deepEqual(trustedIpHeaders("203.0.113.9", { TRUSTED_PROXY_HOPS: "1" }), {});
    assert.deepEqual(trustedIpHeaders("203.0.113.9", { ...env, BACKOFFICE_PROXY_SECRET: "   " }), {});
  });

  it("refuses an entry that is not an IP address", () => {
    for (const value of ["localhost", "unknown", "203.0.113", "", "203.0.113.9 extra"]) {
      assert.deepEqual(trustedIpHeaders(value, env), {}, value);
    }
  });

  it("accepts IPv6 and strips a port from IPv4 or bracketed IPv6", () => {
    assert.deepEqual(trustedIpHeaders("2001:db8::1", env), sent("2001:db8::1"));
    assert.deepEqual(trustedIpHeaders("[2001:db8::1]:4433", env), sent("2001:db8::1"));
    assert.deepEqual(trustedIpHeaders("[::1]:5678", env), sent("::1"));
    assert.deepEqual(trustedIpHeaders("203.0.113.9:5678", env), sent("203.0.113.9"));
  });
});

describe("clientIpConfigProblem", () => {
  const SECRET = "s3cret-VALUE-do-not-print";

  it("reports a secret without a valid hops count, and names the variable to fix", () => {
    for (const hops of [undefined, "", "0", "abc", "1.5", "-1"]) {
      const problem = clientIpConfigProblem({ BACKOFFICE_PROXY_SECRET: SECRET, TRUSTED_PROXY_HOPS: hops });
      assert.match(problem ?? "", /TRUSTED_PROXY_HOPS/, String(hops));
    }
  });

  it("never prints the secret's value", () => {
    const problem = clientIpConfigProblem({ NODE_ENV: "production", BACKOFFICE_PROXY_SECRET: SECRET, TRUSTED_PROXY_HOPS: "x" });
    assert.ok(problem);
    assert.equal(problem.includes(SECRET), false);
    assert.equal(clientIpConfigProblem({ NODE_ENV: "production", BACKOFFICE_PROXY_SECRET: "  " })?.includes("  "), false);
  });

  it("reports production without a secret, and names BACKOFFICE_PROXY_SECRET", () => {
    assert.match(clientIpConfigProblem({ NODE_ENV: "production" }) ?? "", /BACKOFFICE_PROXY_SECRET/);
    assert.match(clientIpConfigProblem({ NODE_ENV: "production", TRUSTED_PROXY_HOPS: "1" }) ?? "", /BACKOFFICE_PROXY_SECRET/);
  });

  it("is silent in development without a secret", () => {
    assert.equal(clientIpConfigProblem({ NODE_ENV: "development" }), null);
    assert.equal(clientIpConfigProblem({}), null);
  });

  it("is silent when the secret and a valid hops count are both set", () => {
    assert.equal(clientIpConfigProblem({ NODE_ENV: "production", BACKOFFICE_PROXY_SECRET: SECRET, TRUSTED_PROXY_HOPS: "2" }), null);
    assert.equal(clientIpConfigProblem({ NODE_ENV: "development", BACKOFFICE_PROXY_SECRET: SECRET, TRUSTED_PROXY_HOPS: "1" }), null);
  });
});
