// Run with: node --test src/lib/admin-refusals.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { refusalFor as refusalForIn } from "./admin-refusals.ts";
import { makeT } from "../i18n/translate.ts";

const en = makeT("en");
const fr = makeT("fr");
const refusalFor = (code, payload) => refusalForIn(code, payload, en);

describe("refusalFor", () => {
  it("names the clinic requirement and suspension", () => {
    assert.equal(refusalFor("CLINIC_REQUIRED")?.title, "Choose a clinic first");
    assert.match(refusalFor("CLINIC_SUSPENDED")?.description ?? "", /suspended/);
  });
  it("counts the patient assignments and open alerts that block a clinic change", () => {
    assert.equal(
      refusalFor("PATIENTS_STILL_IN_CLINIC", { assignments: 1, openAlerts: 3 })?.description,
      "Move 1 patient assignment and 3 open alerts before changing clinic.",
    );
    assert.equal(
      refusalFor("PATIENTS_STILL_IN_CLINIC", { assignments: 0, openAlerts: 1 })?.description,
      "Move 0 patient assignments and 1 open alert before changing clinic.",
    );
  });
  it("counts the crises left without a recipient when a cover is cancelled", () => {
    assert.match(refusalFor("CRISIS_WITHOUT_RECIPIENT", { count: 1 })?.description ?? "", /^1 crisis would have no clinician/);
    assert.match(refusalFor("CRISIS_WITHOUT_RECIPIENT", { count: 2 })?.description ?? "", /^2 crises would/);
  });
  it("counts zero when the body carries no number, never a guessed one", () => {
    assert.match(refusalFor("CRISIS_WITHOUT_RECIPIENT", undefined)?.description ?? "", /^0 crises/);
  });
  it("leaves other codes to the API message", () => {
    assert.equal(refusalFor("SOMETHING_ELSE"), null);
    assert.equal(refusalFor(undefined), null);
  });
});

describe("in French", () => {
  it("builds the sentence in French", () => {
    assert.equal(refusalForIn("PATIENTS_STILL_IN_CLINIC", { assignments: 1, openAlerts: 2 }, fr)?.description, "Transférez 1 suivi de patient et 2 alertes ouvertes avant de changer de clinique.");
  });
});
