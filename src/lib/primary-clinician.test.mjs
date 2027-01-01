// Run with: node --test src/lib/primary-clinician.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hasNoPrimaryWarning, primaryActionLabel as primaryActionLabelIn, primaryMarker as primaryMarkerIn, primarySuccessMessage as primarySuccessMessageIn } from "./primary-clinician.ts";
import { makeT } from "../i18n/translate.ts";

const en = makeT("en");
const fr = makeT("fr");
const primaryMarker = (row) => primaryMarkerIn(row, en);
const primaryActionLabel = (status) => primaryActionLabelIn(status, en);
const primarySuccessMessage = (status) => primarySuccessMessageIn(status, en);

describe("primaryMarker", () => {
  it("marks an ACTIVE primary as Primary", () => {
    assert.deepEqual(primaryMarker({ status: "ACTIVE", isPrimary: true }), { label: "Primary", tone: "info" });
  });

  it("marks a PENDING row flagged primary as a proposal, never as the primary", () => {
    assert.deepEqual(primaryMarker({ status: "PENDING", isPrimary: true }), { label: "Proposed as primary", tone: "neutral" });
  });

  it("marks nothing for a row that is not flagged, whatever its status", () => {
    assert.equal(primaryMarker({ status: "ACTIVE", isPrimary: false }), null);
    assert.equal(primaryMarker({ status: "PENDING", isPrimary: false }), null);
  });

  it("marks nothing for an ENDED row, even if it kept the flag", () => {
    assert.equal(primaryMarker({ status: "ENDED", isPrimary: true }), null);
  });
});

describe("primaryActionLabel", () => {
  it("offers Make primary on an accepted clinician and Propose as primary on a pending one", () => {
    assert.equal(primaryActionLabel("ACTIVE"), "Make primary");
    assert.equal(primaryActionLabel("PENDING"), "Propose as primary");
  });
});

describe("hasNoPrimaryWarning", () => {
  it("warns only when the API says the patient has no primary clinician", () => {
    assert.equal(hasNoPrimaryWarning(false), true);
    assert.equal(hasNoPrimaryWarning(true), false);
    assert.equal(hasNoPrimaryWarning(undefined), false);
  });
});

describe("primarySuccessMessage", () => {
  it("says a proposal changes nothing for the patient yet", () => {
    assert.equal(primarySuccessMessage("PENDING"), "Proposed as primary. The current primary clinician stays until the patient accepts.");
  });

  it("confirms the primary clinician changed for an accepted clinician", () => {
    assert.equal(primarySuccessMessage("ACTIVE"), "Primary clinician updated");
  });
});

describe("in French", () => {
  it("builds the sentence in French", () => {
    assert.equal(primaryMarkerIn({ status: "ACTIVE", isPrimary: true }, fr)?.label, "Référent");
    assert.equal(primaryActionLabelIn("ACTIVE", fr), "Désigner comme référent");
    assert.equal(primarySuccessMessageIn("ACTIVE", fr), "Clinicien référent mis à jour");
  });
});
