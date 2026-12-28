// Run with: node --test src/lib/clinic-form.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clinicPayload as clinicPayloadIn } from "./clinic-form.ts";
import { makeT } from "../i18n/translate.ts";

const en = makeT("en");
const fr = makeT("fr");
const clinicPayload = (value, editing) => clinicPayloadIn(value, editing, en);

const draft = (over = {}) => ({ name: " Riverside ", country: " FR ", timezone: "Europe/Paris", emergencyNumber: "", crisisResponseMinutes: "", alertResponseHours: "", reviewResponseHours: "", ...over });

describe("clinicPayload while editing (H7: an emptied field is cleared, never ignored)", () => {
  it("never sends the country, and no number unless one was typed: a clinic keeps both", () => {
    assert.deepEqual(clinicPayload(draft({ emergencyNumber: "   " }), true), {
      ok: true,
      input: { name: "Riverside", timezone: "Europe/Paris", crisisResponseMinutes: null, alertResponseHours: null, reviewResponseHours: null },
    });
  });

  it("a number typed for a clinic that had none is sent as is", () => {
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

describe("clinicPayload response delays (empty = technical default, shown as Not validated)", () => {
  it("while creating, an empty delay is left out so the API keeps 15 min / 72 h", () => {
    const result = clinicPayload(draft(), false);
    assert.equal("crisisResponseMinutes" in result.input, false);
    assert.equal("alertResponseHours" in result.input, false);
  });
  it("while creating, typed whole numbers are sent", () => {
    const result = clinicPayload(draft({ crisisResponseMinutes: " 10 ", alertResponseHours: "48" }), false);
    assert.deepEqual(result.input, { name: "Riverside", country: "FR", timezone: "Europe/Paris", crisisResponseMinutes: 10, alertResponseHours: 48 });
  });
  it("while editing, an emptied delay is sent as null, which restores the default", () => {
    const result = clinicPayload(draft({ crisisResponseMinutes: "", alertResponseHours: "" }), true);
    assert.equal(result.input.crisisResponseMinutes, null);
    assert.equal(result.input.alertResponseHours, null);
  });
  it("refuses a bad crisis delay (0, negative, decimal, text, exponent), naming the field", () => {
    for (const value of ["0", "-5", "1.5", "abc", "1e3"]) {
      assert.deepEqual(clinicPayload(draft({ crisisResponseMinutes: value }), true), { ok: false, field: "crisisResponseMinutes", message: "Enter whole minutes (1 or more), or leave it empty." });
    }
  });
  it("the delay of a text to review is sent, cleared on edit and refused when unreadable", () => {
    assert.equal(clinicPayload(draft({ reviewResponseHours: "12" }), false).input.reviewResponseHours, 12);
    assert.equal(clinicPayload(draft(), true).input.reviewResponseHours, null);
    assert.equal(clinicPayload(draft({ reviewResponseHours: "1.5" }), true).field, "reviewResponseHours");
  });
  it("refuses a bad alert delay, naming the field", () => {
    assert.equal(clinicPayload(draft({ alertResponseHours: "two" }), false).field, "alertResponseHours");
  });
});

describe("in French", () => {
  it("builds the sentence in French", () => {
    assert.equal(clinicPayloadIn(draft({ timezone: " " }), true, fr).message, "Le fuseau horaire est obligatoire.");
  });
});
