// Run with: node --test src/lib/emergency.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { absenceLabel as absenceLabelIn, caseSteps, patientLabel, reasonError as reasonErrorIn, REASON_MAX, REASON_MIN } from "./emergency.ts";
import { makeT } from "../i18n/translate.ts";

const en = makeT("en");
const fr = makeT("fr");
const reasonError = (text) => reasonErrorIn(text, en);
const absenceLabel = (kind) => absenceLabelIn(kind, en);

describe("reasonError", () => {
  it("requires a reason", () => {
    assert.equal(reasonError(""), "A reason is required.");
    assert.equal(reasonError("      "), "A reason is required.");
  });

  it("counts the trimmed length against the API's 10-character minimum", () => {
    assert.match(reasonError("too short"), /at least 10 characters \(9\/10\)/);
    assert.equal(reasonError("  exactly 10 "), null);
    assert.equal(reasonError("x".repeat(REASON_MIN)), null);
  });

  it("refuses more than the API's maximum", () => {
    assert.equal(reasonError("x".repeat(REASON_MAX)), null);
    assert.equal(reasonError("x".repeat(REASON_MAX + 1)), `At most ${REASON_MAX} characters.`);
  });
});

describe("absenceLabel", () => {
  it("names the kinds of absence and falls back safely", () => {
    assert.equal(absenceLabel("LEAVE"), "On leave");
    assert.equal(absenceLabel("TRAVEL"), "Travelling");
    assert.equal(absenceLabel("UNAVAILABLE"), "Unavailable");
    assert.equal(absenceLabel("SOMETHING_NEW"), "Away");
  });
});

describe("patientLabel / caseSteps", () => {
  it("shows the nickname and number only", () => {
    assert.equal(patientLabel({ nickname: "Sam", patientNumber: 12 }), "Sam · #12");
  });

  it("knows which steps of a case are done", () => {
    assert.deepEqual(caseSteps({ transferredAt: null, crisisEventId: null }), { transferred: false, sosRaised: false });
    assert.deepEqual(caseSteps({ transferredAt: "2026-11-22T10:00:00Z", crisisEventId: "c1" }), { transferred: true, sosRaised: true });
  });
});

describe("in French", () => {
  it("builds the sentence in French", () => {
    assert.equal(reasonErrorIn("", fr), "Un motif est obligatoire.");
    assert.equal(absenceLabelIn("LEAVE", fr), "En congé");
  });
});
