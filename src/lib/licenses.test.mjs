// Run with: node --test src/lib/licenses.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isResubmission } from "./licenses.ts";

const rejected = { status: "REJECTED", rejectionReason: "Not in register", createdAt: "2026-11-01T00:00:00Z", verifiedAt: null };

describe("isResubmission", () => {
  it("is true for a PENDING account whose latest verification was REJECTED", () => {
    assert.equal(isResubmission({ status: "PENDING", latestLicenseVerification: rejected }), true);
  });

  it("is false for a first-time submission with no verification history", () => {
    assert.equal(isResubmission({ status: "PENDING", latestLicenseVerification: null }), false);
  });

  it("is false once the latest verification is no longer REJECTED", () => {
    assert.equal(isResubmission({ status: "PENDING", latestLicenseVerification: { ...rejected, status: "PENDING" } }), false);
  });

  it("is false when the account is not PENDING", () => {
    assert.equal(isResubmission({ status: "SUSPENDED", latestLicenseVerification: rejected }), false);
    assert.equal(isResubmission({ status: "ACTIVE", latestLicenseVerification: rejected }), false);
  });
});
