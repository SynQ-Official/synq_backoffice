// Run with: node --test src/lib/notification-text.test.mjs
import assert from "node:assert/strict";
import { it } from "node:test";
import { makeT } from "../i18n/translate.ts";
import { notificationText } from "./notification-text.ts";

it("translates API texts, fixed or with a variable part, and leaves the rest as sent", () => {
  const fr = makeT("fr");
  const text = "SQ-4 gave their consent: the follow-up is now active.";
  assert.equal(notificationText(text, makeT("en")), text);
  assert.equal(notificationText(text, fr), "SQ-4 a donné son consentement : le suivi est actif.");
  assert.equal(notificationText("Alert with no clinician", fr), "Alerte sans clinicien");
  assert.equal(notificationText("Journal engine is down: slow", fr), "Moteur du journal : hors service (lent)");
  assert.equal(notificationText("Bonjour à tous", fr), "Bonjour à tous");
});
