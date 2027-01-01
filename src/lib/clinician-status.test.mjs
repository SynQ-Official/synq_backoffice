// Run with: node --test src/lib/clinician-status.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { statusConfirmText as statusConfirmTextIn, statusResultMessage as statusResultMessageIn } from "./clinician-status.ts";
import { makeT } from "../i18n/translate.ts";

const en = makeT("en");
const fr = makeT("fr");
const statusConfirmText = (action, name, followUps) => statusConfirmTextIn(action, name, followUps, en);
const statusResultMessage = (value) => statusResultMessageIn(value, en);

const result = { id: "p1", status: "DEACTIVATED", affectedPatients: 3, uncovered: false, rerouted: 2, withoutRecipient: 0 };

describe("statusConfirmText", () => {
  it("says a departure keeps the follow-ups and lists them to reassign", () => {
    const text = statusConfirmText("DEACTIVATED", "Ana Diaz", 3);
    assert.match(text, /Their 3 follow-ups stay open and go to the "To reassign" list/);
    assert.match(text, /move at once to a replacement/);
    assert.match(text, /Requests still waiting for the clinician or the patient stay open, in the "To reassign" list\. Nothing ends by itself\.$/);
  });

  it("does not send a suspended clinician's follow-ups to the list", () => {
    const text = statusConfirmText("SUSPENDED", "Ana Diaz", 1);
    assert.match(text, /Their 1 follow-up stays open until you book cover or reassign/);
    assert.match(text, /Requests still waiting .* stay open, in the "To reassign" list\. Nothing ends by itself\.$/);
  });
});

describe("statusResultMessage", () => {
  it("says the follow-ups to reassign and both alert counts", () => {
    assert.equal(statusResultMessage(result), "Clinician deactivated · 3 follow-ups to reassign · 2 alerts handed over · 0 alerts with nobody");
  });

  it("says the waiting requests to reassign", () => {
    assert.match(statusResultMessage({ ...result, pendingRequests: 1 }), /3 follow-ups to reassign · 1 waiting request to reassign/);
  });

  it("omits alert counts the API did not send", () => {
    const { rerouted, withoutRecipient, ...bare } = result;
    assert.equal(statusResultMessage(bare), "Clinician deactivated · 3 follow-ups to reassign");
  });

  it("keeps the suspension wording", () => {
    assert.equal(statusResultMessage({ ...result, status: "SUSPENDED", rerouted: 0 }), "Clinician suspended · 3 active patients");
  });
});

describe("in French", () => {
  it("builds the sentence in French", () => {
    assert.match(statusConfirmTextIn("DEACTIVATED", "Ana Diaz", 3, fr), /Ses 3 suivis restent ouverts et passent dans la liste « À réaffecter »/);
    assert.equal(statusResultMessageIn(result, fr), "Clinicien désactivé · 3 suivis à réaffecter · 2 alertes transmises · 0 alerte sans personne");
  });
});
