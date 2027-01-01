// Run with: node --test src/lib/coverage.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { showCoverNow } from "./coverage.ts";

const row = (over = {}) => ({ unavailableReason: null, absences: [], ...over });

describe("showCoverNow", () => {
  it("shows the coverers of a clinician who is unavailable (leave or lapsed licence, or account)", () => {
    assert.equal(showCoverNow(row({ unavailableReason: "AWAY" })), true);
    assert.equal(showCoverNow(row({ unavailableReason: "LICENCE_EXPIRED" })), true);
    assert.equal(showCoverNow(row({ unavailableReason: "ACCOUNT" })), true);
  });
  it("shows the planned absence cover in effect for an available clinician", () => {
    assert.equal(showCoverNow(row({ absences: [{ active: true }] })), true);
  });
  it("hides a clinic on-call that merely covers an available clinician, and an absence not yet in effect", () => {
    assert.equal(showCoverNow(row()), false);
    assert.equal(showCoverNow(row({ absences: [{ active: false }] })), false);
  });
});
