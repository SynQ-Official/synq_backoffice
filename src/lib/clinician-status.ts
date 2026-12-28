import type { PsychologistStatus, PsychologistStatusResult } from "../types/admin";
import { msg, type T } from "../i18n/translate.ts";

export const TO_REASSIGN_LABEL = msg("To reassign");
export const TO_REASSIGN_HREF = "/admin/assignments?view=to-reassign";

/** What the confirmation says will happen, as POST status does it on the API. */
export function statusConfirmText(action: Exclude<PsychologistStatus, "PENDING">, name: string, followUps: number, t: T): string | undefined {
  if (action === "ACTIVE") return t("They can sign in again. Reactivation needs a verified, unexpired licence.");
  const out = t("{name} is signed out and can no longer open any patient. Open alerts move at once to a replacement, otherwise to the clinic on-call; when nobody can take them, the clinic leads and the administrators are told.", { name });
  const kept = action === "DEACTIVATED"
    ? t.n(followUps, 'Their {count} follow-up stays open and goes to the "{list}" list in Care assignments.', 'Their {count} follow-ups stay open and go to the "{list}" list in Care assignments.', { list: t(TO_REASSIGN_LABEL) })
    : t.n(followUps, "Their {count} follow-up stays open until you book cover or reassign.", "Their {count} follow-ups stay open until you book cover or reassign.");
  const requests = action === "DEACTIVATED"
    ? t("Requests still waiting for the clinician or the patient go to the same list. Nothing ends by itself.")
    : t("Nothing ends by itself, except requests still waiting for the clinician or the patient, which are closed.");
  return `${out} ${kept} ${requests}`;
}

/** The toast after a status change. A departure always says both alert counts, zero included. */
export function statusResultMessage(r: PsychologistStatusResult, t: T): string {
  if (r.status === "ACTIVE") return t("Clinician reactivated");
  const left = r.status === "DEACTIVATED";
  const parts = [
    left ? t("Clinician deactivated") : r.status === "SUSPENDED" ? t("Clinician suspended") : t("Clinician pending"),
    left ? t.n(r.affectedPatients, "{count} follow-up to reassign", "{count} follow-ups to reassign") : t.n(r.affectedPatients, "{count} active patient", "{count} active patients"),
  ];
  if (r.pendingRequests) parts.push(t.n(r.pendingRequests, "{count} waiting request to reassign", "{count} waiting requests to reassign"));
  if (r.closedRequests) parts.push(t.n(r.closedRequests, "{count} open request closed", "{count} open requests closed"));
  if (r.uncovered) parts.push(t("NO COVER"));
  // Absent when the clinician was already suspended: their alerts left then.
  if (r.rerouted !== undefined && (left || r.rerouted)) parts.push(t.n(r.rerouted, "{count} alert handed over", "{count} alerts handed over"));
  if (r.withoutRecipient !== undefined && (left || r.withoutRecipient)) parts.push(t.n(r.withoutRecipient, "{count} alert with nobody", "{count} alerts with nobody"));
  return parts.join(" · ");
}
