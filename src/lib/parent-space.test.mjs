// Run with: node --test src/lib/parent-space.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isParentSpaceEnabled, PARENT_SPACE_HREFS } from "./parent-space.ts";

describe("parent space setting (back office)", () => {
  it("is on only for the exact value 'true'", () => {
    assert.equal(isParentSpaceEnabled("true"), true);
    for (const value of ["false", "", "1", "TRUE", " true", "yes", undefined]) assert.equal(isParentSpaceEnabled(value), false, String(value));
  });
  it("covers the family and parent-library pages", () => {
    assert.deepEqual([...PARENT_SPACE_HREFS].sort(), ["/admin/family", "/admin/parent-library"]);
  });
});
