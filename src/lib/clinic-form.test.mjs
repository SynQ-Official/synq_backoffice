// Run with: node --test src/lib/clinic-form.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clinicPayload } from "./clinic-form.ts";

const draft = (over = {}) => ({ name: " Riverside ", country: " FR ", timezone: "Europe/Paris", emergencyNumber: "", ...over });

describe("clinicPayload while editing (H7: an emptied field is cleared, never ignored)", () => {
  it("an emptied emergency number is sent as null, so the stored number is really cleared", () => {
    assert.deepEqual(clinicPayload(draft({ emergencyNumber: "   " }), true), {
      ok: true,
      input: { name: "Riverside", country: "FR", timezone: "Europe/Paris", emergencyNumber: null },
    });
  });

  it("a number the form has normalised is sent as is", () => {
    const result = clinicPayload(draft({ emergencyNumber: "+33612345678" }), true);
    assert.equal(result.ok, true);
    assert.equal(result.input.emergencyNumber, "+33612345678");
  });

  it("an emptied timezone is an error, the column is not nullable", () => {
    assert.deepEqual(clinicPayload(draft({ timezone: "  " }), true), { ok: false, field: "timezone", message: "Timezone is required." });
  });
});

describe("clinicPayload while creating (empty stays undefined)", () => {
  it("an empty emergency number is left out", () => {
    const result = clinicPayload(draft({ emergencyNumber: "" }), false);
    assert.equal(result.ok, true);
    assert.equal(result.input.emergencyNumber, undefined);
  });

  it("an empty timezone is left out, so the API default (UTC) applies", () => {
    const result = clinicPayload(draft({ timezone: "" }), false);
    assert.equal(result.ok, true);
    assert.equal(result.input.timezone, undefined);
  });

  it("a typed timezone and number are sent", () => {
    assert.deepEqual(clinicPayload(draft({ emergencyNumber: "999" }), false), {
      ok: true,
      input: { name: "Riverside", country: "FR", timezone: "Europe/Paris", emergencyNumber: "999" },
    });
  });
});
