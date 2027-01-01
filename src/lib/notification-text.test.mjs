// Run with: node --test src/lib/notification-text.test.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { makeT } from "../i18n/translate.ts";
import { FR } from "../i18n/fr/index.ts";
import { healthText, notificationText } from "./notification-text.ts";

it("translates API texts, fixed or with a variable part, and leaves the rest as sent", () => {
  const fr = makeT("fr");
  const text = "SQ-4 gave their consent: the follow-up is now active.";
  assert.equal(notificationText(text, makeT("en")), text);
  assert.equal(notificationText(text, fr), "SQ-4 a donné son consentement : le suivi est actif.");
  assert.equal(notificationText("Alert with no clinician", fr), "Alerte sans clinicien");
  assert.equal(
    notificationText("3 alert e-mails could not be delivered since 2026-12-29 14:05 UTC. Check the queue and contact the recipients.", fr),
    "3 e-mails d’alerte n’ont pas pu être délivrés depuis le 2026-12-29 14:05 (UTC). Vérifiez la file et contactez les destinataires.",
  );
  assert.equal(healthText("Journal engine is down: slow", fr), "Moteur du journal : hors service (lent)");
  assert.equal(notificationText("SynQ is down", fr), "SynQ is down");
  assert.equal(notificationText("Bonjour à tous", fr), "Bonjour à tous");
});

const RULES = fileURLToPath(new URL("../../../synq_backend/src/modules/lumina/lumina.rules.ts", import.meta.url));
it("has the French of every Lumina rule the API describes", { skip: !existsSync(RULES) && "no sibling API source" }, () => {
  const texts = [...readFileSync(RULES, "utf8").matchAll(/description: '([^']+)'/g)].map((match) => match[1]);
  assert.ok(texts.length > 10);
  assert.deepEqual(texts.filter((text) => !Object.hasOwn(FR, text)), []);
});
