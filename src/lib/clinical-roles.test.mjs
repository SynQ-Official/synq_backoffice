// Run with: node --test src/lib/clinical-roles.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isClinicalRole } from "./clinical-roles.ts";

describe("isClinicalRole", () => {
  it("is true for the four roles that take patients", () => {
    for (const role of ["PSYCHIATRIST", "PSYCHOLOGIST", "THERAPIST", "NURSE"]) assert.equal(isClinicalRole(role), true, role);
  });
  it("is false for the care coordinator and an unknown value", () => {
    assert.equal(isClinicalRole("CARE_COORDINATOR"), false);
    assert.equal(isClinicalRole("SOMETHING_NEW"), false);
    assert.equal(isClinicalRole(undefined), false);
  });
});
