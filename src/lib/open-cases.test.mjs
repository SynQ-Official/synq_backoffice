// Run with: node --test src/lib/open-cases.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deletedToastMessage as deletedToastMessageIn, openCaseCount, openCaseIds, readOpenCasesConflict } from "./open-cases.ts";
import { makeT } from "../i18n/translate.ts";

const en = makeT("en");
const fr = makeT("fr");
const deletedToastMessage = (counts) => deletedToastMessageIn(counts, en);

const cases = {
  crises: [{ id: "c1", status: "PENDING", severity: "HIGH", triggerType: "NLP", createdAt: "2026-12-01T10:00:00Z" }],
  alerts: [
    { id: "a1", status: "OPEN", severity: "LOW", type: "MANUAL", triggeredAt: "2026-12-01T11:00:00Z", routedTo: null, crisisEventId: null },
    { id: "a2", status: "ACKNOWLEDGED", severity: "HIGH", type: "CRISIS", triggeredAt: "2026-12-01T12:00:00Z", routedTo: { id: "p1", firstName: "Ana", lastName: "Diaz" }, crisisEventId: "c1" },
  ],
  emergencies: [{ id: "e1", createdAt: "2026-12-01T09:00:00Z", transferredAt: null }],
};

describe("openCaseIds", () => {
  it("lists every open case id, crises then alerts then emergency cases", () => {
    assert.deepEqual(openCaseIds(cases), ["c1", "a1", "a2", "e1"]);
  });

  it("is empty when nothing is open", () => {
    assert.deepEqual(openCaseIds({ crises: [], alerts: [], emergencies: [] }), []);
  });
});

describe("openCaseCount", () => {
  it("counts each kind and the total", () => {
    assert.deepEqual(openCaseCount(cases), { crises: 1, alerts: 2, emergencies: 1, total: 4 });
    assert.equal(openCaseCount({ crises: [], alerts: [], emergencies: [] }).total, 0);
  });
});

describe("readOpenCasesConflict", () => {
  const body = { code: "OPEN_CASES", message: "This patient has open cases you have not seen. Review them, then delete.", ...cases };

  it("reads the lists of an OPEN_CASES answer", () => {
    assert.deepEqual(readOpenCasesConflict(body), cases);
  });

  it("returns null for any other answer, never an empty list", () => {
    assert.equal(readOpenCasesConflict({ code: "SOMETHING_ELSE", ...cases }), null);
    assert.equal(readOpenCasesConflict({ message: "Conflict" }), null);
    assert.equal(readOpenCasesConflict(null), null);
    assert.equal(readOpenCasesConflict("OPEN_CASES"), null);
    assert.equal(readOpenCasesConflict(undefined), null);
  });

  it("returns null when a list is missing or is not a list", () => {
    assert.equal(readOpenCasesConflict({ code: "OPEN_CASES", crises: [], alerts: [] }), null);
    assert.equal(readOpenCasesConflict({ code: "OPEN_CASES", crises: "c1", alerts: [], emergencies: [] }), null);
  });

  it("returns null when an entry has no id", () => {
    assert.equal(readOpenCasesConflict({ code: "OPEN_CASES", crises: [{ status: "PENDING" }], alerts: [], emergencies: [] }), null);
  });
});

describe("deletedToastMessage", () => {
  it("says only Account deleted when no case was closed", () => {
    assert.equal(deletedToastMessage({ closedCrises: 0, closedAlerts: 0, closedEmergencies: 0 }), "Account deleted");
    assert.equal(deletedToastMessage(undefined), "Account deleted");
  });

  it("counts missing or non-numeric counts as 0", () => {
    assert.equal(deletedToastMessage({}), "Account deleted");
    assert.equal(deletedToastMessage({ closedCrises: "2", closedAlerts: undefined, closedEmergencies: null }), "Account deleted");
    assert.equal(deletedToastMessage({ closedCrises: NaN, closedAlerts: 1, closedEmergencies: 0 }), "Account deleted · 1 open case closed");
  });

  it("adds the number of open cases closed, singular and plural", () => {
    assert.equal(deletedToastMessage({ closedCrises: 1, closedAlerts: 0, closedEmergencies: 0 }), "Account deleted · 1 open case closed");
    assert.equal(deletedToastMessage({ closedCrises: 1, closedAlerts: 2, closedEmergencies: 1 }), "Account deleted · 4 open cases closed");
  });
});

describe("in French", () => {
  it("builds the sentence in French", () => {
    assert.equal(deletedToastMessageIn({ closedCrises: 2 }, fr), "Compte supprimé · 2 dossiers ouverts clos");
  });
});
