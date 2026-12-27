// Run with: node --test src/lib/crisis-numbers.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countriesWithoutNumber } from "./crisis-numbers.ts";

describe("countriesWithoutNumber", () => {
  it("keeps only the countries with no number, busiest first", () => {
    const rows = [
      { country: "TN", configured: true, patients: 40 },
      { country: "FR", configured: false, patients: 3 },
      { country: "AE", configured: false, patients: 12 },
      { country: "MA", configured: false, patients: 3 },
    ];
    assert.deepEqual(countriesWithoutNumber(rows).map((r) => r.country), ["AE", "FR", "MA"]);
  });
  it("a configured country is never listed, and an empty table lists nothing", () => {
    assert.deepEqual(countriesWithoutNumber([{ country: "TN", configured: true, patients: 1 }]), []);
    assert.deepEqual(countriesWithoutNumber([]), []);
  });
  it("does not change the input", () => {
    const rows = [{ country: "FR", configured: false, patients: 1 }];
    countriesWithoutNumber(rows);
    assert.equal(rows.length, 1);
  });
});
