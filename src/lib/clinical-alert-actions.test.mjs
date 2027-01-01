// Run with: node --test src/lib/clinical-alert-actions.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canDismissAlert } from "./clinical-alert-actions.ts";

const waiting = { status: "OPEN", routedToId: null, crisisEventId: null };

describe("canDismissAlert", () => {
  it("allows an open or acknowledged alert that no clinician holds and no crisis owns", () => {
    assert.equal(canDismissAlert(waiting), true);
    assert.equal(canDismissAlert({ ...waiting, status: "ACKNOWLEDGED" }), true);
  });

  it("refuses closed alerts, routed alerts and alerts that belong to a crisis", () => {
    assert.equal(canDismissAlert({ ...waiting, status: "RESOLVED" }), false);
    assert.equal(canDismissAlert({ ...waiting, status: "DISMISSED" }), false);
    assert.equal(canDismissAlert({ ...waiting, routedToId: "psy-1" }), false);
    assert.equal(canDismissAlert({ ...waiting, crisisEventId: "crisis-1" }), false);
  });
});
