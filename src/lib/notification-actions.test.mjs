// Run with: node --test src/lib/notification-actions.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isMyNotification } from "./notification-actions.ts";

const ME = "admin-1";

describe("isMyNotification", () => {
  it("accepts a notification addressed to the calling administrator", () => {
    assert.equal(isMyNotification({ admin: { id: ME } }, ME), true);
  });

  it("refuses another administrator's notification", () => {
    assert.equal(isMyNotification({ admin: { id: "admin-2" } }, ME), false);
  });

  it("refuses a clinician's or a patient's notification", () => {
    assert.equal(isMyNotification({ admin: null }, ME), false);
  });

  it("refuses a notification without an admin field", () => {
    assert.equal(isMyNotification({}, ME), false);
  });
});
