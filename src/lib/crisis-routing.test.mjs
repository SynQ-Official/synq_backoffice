// Run with: node --test src/lib/crisis-routing.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { escalationToast as escalationToastIn, routingWarning as routingWarningIn, unroutedMessage as unroutedMessageIn } from "./crisis-routing.ts";
import { makeT } from "../i18n/translate.ts";

const en = makeT("en");
const fr = makeT("fr");
const unroutedMessage = (reason) => unroutedMessageIn(reason, en);
const routingWarning = (shown) => routingWarningIn(shown, en);
const escalationToast = (routing) => escalationToastIn(routing, en);

const unrouted = (reason) => ({ clinicalAlertId: null, routedToId: null, unrouted: true, reason });
const held = { clinicalAlertId: "a1", routedToId: "psy-a", unrouted: false };

describe("unroutedMessage (M9: the real reason)", () => {
  it("names each reason with its own text", () => {
    assert.equal(unroutedMessage("ANONYMOUS_SESSION"), "No clinical alert was routed: the session was anonymous.");
    assert.equal(
      unroutedMessage("NO_CLINICIAN"),
      "No clinical alert was routed: this patient has no clinician. Use “Propose an assignment”.",
    );
    assert.equal(
      unroutedMessage("NO_SAFETY_CONSENT"),
      "No clinical alert was routed: the patient has not agreed to share safety alerts with their clinicians. Contact the patient through your emergency procedure.",
    );
    assert.equal(
      unroutedMessage("NOBODY_AVAILABLE"),
      "No clinician holds this alert: the patient's clinicians were away or unavailable. Check coverage, then escalate again or reassign.",
    );
  });

  it("an unknown or missing reason is the generic line", () => {
    assert.equal(unroutedMessage(undefined), "No clinician holds this crisis yet.");
    assert.equal(unroutedMessage(null), "No clinician holds this crisis yet.");
    assert.equal(unroutedMessage("SOMETHING_NEW"), "No clinician holds this crisis yet.");
  });
});

describe("routingWarning (M9: the warning comes from the crisis on screen only)", () => {
  it("shows the real reason of the displayed open crisis", () => {
    assert.equal(routingWarning({ routing: unrouted("NO_SAFETY_CONSENT") }), unroutedMessage("NO_SAFETY_CONSENT"));
  });

  it("is absent for a crisis a clinician holds", () => {
    assert.equal(routingWarning({ routing: held }), null);
  });

  it("is absent for a closed crisis (routing null) and while nothing is loaded", () => {
    assert.equal(routingWarning({ routing: null }), null);
    assert.equal(routingWarning(undefined), null);
  });

  it("a crisis routed since (the refetch after an escalation) no longer warns", () => {
    assert.equal(routingWarning({ routing: held }), null);
  });

  it("another crisis shows its own reason, never the previous one's", () => {
    assert.equal(routingWarning({ routing: unrouted("NO_CLINICIAN") }), unroutedMessage("NO_CLINICIAN"));
    assert.equal(routingWarning({ routing: unrouted("ANONYMOUS_SESSION") }), unroutedMessage("ANONYMOUS_SESSION"));
  });
});

describe("escalationToast (the escalate answer may come back with no routing when the crisis closed at the same instant)", () => {
  it("no routing says only that the crisis was escalated", () => {
    assert.equal(escalationToast(null), "Crisis escalated");
    assert.equal(escalationToast(undefined), "Crisis escalated");
  });

  it("an unrouted answer says no clinician could be routed", () => {
    assert.equal(escalationToast(unrouted("NOBODY_AVAILABLE")), "Crisis escalated, but no clinician could be routed");
  });

  it("a routed answer says it was routed", () => {
    assert.equal(escalationToast(held), "Crisis escalated and routed to a clinician");
  });
});

describe("in French", () => {
  it("builds the sentence in French", () => {
    assert.equal(unroutedMessageIn(undefined, fr), "Aucun clinicien ne tient encore cette crise.");
    assert.equal(routingWarningIn({ routing: unrouted(undefined) }, fr), "Aucun clinicien ne tient encore cette crise.");
    assert.equal(escalationToastIn(null, fr), "Crise escaladée");
  });
});
