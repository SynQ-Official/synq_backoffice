// Run with: node --test src/lib/clinician-form.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clinicianPayload as clinicianPayloadIn } from "./clinician-form.ts";
import { makeT } from "../i18n/translate.ts";

const en = makeT("en");
const fr = makeT("fr");
const clinicianPayload = (value, phoneOk) => clinicianPayloadIn(value, phoneOk, en);

// The app's phone check is injected: this stub accepts numbers that start with + and have 8 or more digits.
const phoneOk = (raw) => raw.startsWith("+") && raw.replace(/\D/g, "").length >= 8;
const draft = (over = {}) => ({ email: " ana@clinic.example ", firstName: " Ana ", lastName: "Haddad", clinicalRole: "PSYCHOLOGIST", clinicId: "c1", licenseNumber: "", language: "", phone: "", ...over });
const payload = (over) => clinicianPayload(draft(over), phoneOk);

describe("clinicianPayload (create a clinician, admin only)", () => {
  it("trims the text and sends the required fields", () => {
    assert.deepEqual(payload(), { ok: true, input: { email: "ana@clinic.example", firstName: "Ana", lastName: "Haddad", clinicalRole: "PSYCHOLOGIST", clinicId: "c1" } });
  });
  it("leaves empty optional fields out and sends the filled ones", () => {
    assert.deepEqual(payload({ licenseNumber: " 12345 ", language: "AR", phone: "+971 50 123 4567" }), {
      ok: true,
      input: { email: "ana@clinic.example", firstName: "Ana", lastName: "Haddad", clinicalRole: "PSYCHOLOGIST", clinicId: "c1", licenseNumber: "12345", language: "AR", phoneNumber: "+971 50 123 4567" },
    });
  });
  it("shows each wrong field on its own message, not one global error", () => {
    const result = payload({ email: "not-an-email", firstName: " ", lastName: "", clinicalRole: "", clinicId: "" });
    assert.equal(result.ok, false);
    assert.deepEqual(Object.keys(result.errors).sort(), ["clinicId", "clinicalRole", "email", "firstName", "lastName"]);
    assert.equal(result.errors.email, "Enter a valid email address.");
  });
  it("requires a clinic: a clinician always belongs to one", () => {
    assert.equal(payload({ clinicId: "" }).errors.clinicId, "Choose the clinic.");
  });
  it("refuses a phone number the app's check does not accept", () => {
    assert.equal(payload({ phone: "abc" }).errors.phoneNumber?.startsWith("Enter a valid phone number"), true);
  });
  it("caps the names and the licence number", () => {
    assert.equal(payload({ firstName: "a".repeat(81) }).errors.firstName, "Maximum 80 characters.");
    assert.equal(payload({ licenseNumber: "x".repeat(65) }).errors.licenseNumber, "Maximum 64 characters.");
  });
});

describe("in French", () => {
  it("builds the sentence in French", () => {
    assert.equal(clinicianPayloadIn(draft({ clinicId: "" }), phoneOk, fr).errors.clinicId, "Choisissez la clinique.");
  });
});
