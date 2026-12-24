// Run with: node --test src/lib/licence.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { expiryError, minExpiryDate, verifiedMessage } from "./licence.ts";

describe("expiryError", () => {
  it("accepts an empty date, which means unknown", () => {
    assert.equal(expiryError("", new Date(2026, 11, 24)), null);
  });
  it("refuses today and any earlier day", () => {
    assert.equal(expiryError("2026-12-24", new Date(2026, 11, 24)), "The expiry date must be in the future.");
    assert.equal(expiryError("2026-01-01", new Date(2026, 11, 24)), "The expiry date must be in the future.");
  });
  it("accepts tomorrow", () => {
    assert.equal(expiryError("2026-12-25", new Date(2026, 11, 24)), null);
  });
});

describe("minExpiryDate", () => {
  it("is tomorrow, in the local calendar", () => {
    assert.equal(minExpiryDate(new Date(2026, 11, 24)), "2026-12-25");
    assert.equal(minExpiryDate(new Date(2026, 11, 31)), "2027-01-01");
  });
});

describe("verifiedMessage", () => {
  const notice = (state) => `Licence recorded. The account is still ${state}: reactivate it from the Psychologists page, with a reason.`;
  it("says the account is still suspended or deactivated", () => {
    assert.equal(verifiedMessage("SUSPENDED"), notice("suspended"));
    assert.equal(verifiedMessage("DEACTIVATED"), notice("deactivated"));
  });
  it("keeps the usual text when the account is active or unknown", () => {
    assert.equal(verifiedMessage("ACTIVE"), "License verification recorded");
    assert.equal(verifiedMessage(undefined), "License verification recorded");
  });
});
