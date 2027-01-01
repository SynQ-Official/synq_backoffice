// Run with: node --test src/lib/role-change.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { openAlertsOf, roleChangeToast as roleChangeToastIn } from "./role-change.ts";
import { makeT } from "../i18n/translate.ts";

const en = makeT("en");
const fr = makeT("fr");
const roleChangeToast = (result) => roleChangeToastIn(result, en);

const alert = (over = {}) => ({
  id: "al-1", type: "HIGH_RISK_JOURNAL", severity: "HIGH", status: "OPEN", triggeredAt: "2026-01-02T10:00:00.000Z", patientCode: "SQ-7", ...over,
});

describe("openAlertsOf", () => {
  it("reads the OPEN_ALERTS payload: total and the listed alerts", () => {
    assert.deepEqual(openAlertsOf({ code: "OPEN_ALERTS", total: 2, alerts: [alert(), alert({ id: "al-2", severity: "CRITICAL" })] }), {
      total: 2,
      alerts: [alert(), alert({ id: "al-2", severity: "CRITICAL" })],
    });
  });

  it("an unknown shape gives an empty list and no total", () => {
    for (const payload of [undefined, null, "boom", 42, [], {}, { alerts: "nope" }, { total: "3", alerts: null }]) {
      assert.deepEqual(openAlertsOf(payload), { total: 0, alerts: [] });
    }
  });

  it("drops malformed entries and keeps the well-formed ones", () => {
    const payload = { total: 2, alerts: [null, "x", { id: "al-9" }, alert({ triggeredAt: 5 }), alert({ id: "al-3" })] };
    assert.deepEqual(openAlertsOf(payload), { total: 2, alerts: [alert({ id: "al-3" })] });
  });

  it("falls back to the number of listed alerts when the total is missing", () => {
    assert.deepEqual(openAlertsOf({ alerts: [alert()] }), { total: 1, alerts: [alert()] });
  });

  it("never carries fields beyond the listed ones", () => {
    const [kept] = openAlertsOf({ total: 1, alerts: [{ ...alert(), title: "clinical text", description: "secret" }] }).alerts;
    assert.deepEqual(Object.keys(kept).sort(), ["id", "patientCode", "severity", "status", "triggeredAt", "type"]);
  });
});

describe("roleChangeToast", () => {
  it("is the plain confirmation when nothing was handed over", () => {
    assert.equal(roleChangeToast({ primariesHandedOver: 0, patientsWithoutPrimary: 0 }), "Clinician updated");
    assert.equal(roleChangeToast({}), "Clinician updated");
  });

  it("names the patients passed to another clinician", () => {
    assert.equal(roleChangeToast({ primariesHandedOver: 2, patientsWithoutPrimary: 0 }), "Clinician updated · 2 patient(s) passed to another clinician");
  });

  it("names the patients left without a primary clinician", () => {
    assert.equal(roleChangeToast({ primariesHandedOver: 0, patientsWithoutPrimary: 1 }), "Clinician updated · 1 patient(s) without a primary clinician");
  });

  it("gives both counts in order", () => {
    assert.equal(
      roleChangeToast({ primariesHandedOver: 1, patientsWithoutPrimary: 3 }),
      "Clinician updated · 1 patient(s) passed to another clinician · 3 patient(s) without a primary clinician",
    );
  });

  it("ignores counts that are not non-negative numbers", () => {
    assert.equal(roleChangeToast({ primariesHandedOver: "4", patientsWithoutPrimary: -1 }), "Clinician updated");
  });
});

describe("in French", () => {
  it("builds the sentence in French", () => {
    assert.equal(roleChangeToastIn({ patientsWithoutPrimary: 1 }, fr), "Clinicien mis à jour · 1 patient(s) sans clinicien référent");
  });
});
