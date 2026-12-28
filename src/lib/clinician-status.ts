import type { PsychologistStatus, PsychologistStatusResult } from "../types/admin";

export const TO_REASSIGN_LABEL = "To reassign";
export const TO_REASSIGN_HREF = "/admin/assignments?view=to-reassign";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** What the confirmation says will happen, as POST status does it on the API. */
export function statusConfirmText(action: Exclude<PsychologistStatus, "PENDING">, name: string, followUps: number): string | undefined {
  if (action === "ACTIVE") return "They can sign in again. Reactivation needs a verified, unexpired licence.";
  const out = `${name} is signed out and can no longer open any patient. Open alerts move at once to a replacement, otherwise to the clinic on-call; when nobody can take them, the clinic leads and the administrators are told.`;
  const kept = action === "DEACTIVATED"
    ? `Their ${count(followUps, "follow-up")} stay${followUps === 1 ? "s" : ""} open and go${followUps === 1 ? "es" : ""} to the "${TO_REASSIGN_LABEL}" list in Care assignments.`
    : `Their ${count(followUps, "follow-up")} stay${followUps === 1 ? "s" : ""} open until you book cover or reassign.`;
  const requests = action === "DEACTIVATED"
    ? "Requests still waiting for the clinician or the patient go to the same list. Nothing ends by itself."
    : "Nothing ends by itself, except requests still waiting for the clinician or the patient, which are closed.";
  return `${out} ${kept} ${requests}`;
}

/** The toast after a status change. A departure always says both alert counts, zero included. */
export function statusResultMessage(r: PsychologistStatusResult): string {
  if (r.status === "ACTIVE") return "Clinician reactivated";
  const left = r.status === "DEACTIVATED";
  const parts = [
    `Clinician ${r.status.toLowerCase()}`,
    left ? `${count(r.affectedPatients, "follow-up")} to reassign` : count(r.affectedPatients, "active patient"),
  ];
  if (r.pendingRequests) parts.push(`${count(r.pendingRequests, "waiting request")} to reassign`);
  if (r.closedRequests) parts.push(`${count(r.closedRequests, "open request")} closed`);
  if (r.uncovered) parts.push("NO COVER");
  // Absent when the clinician was already suspended: their alerts left then.
  if (r.rerouted !== undefined && (left || r.rerouted)) parts.push(`${count(r.rerouted, "alert")} handed over`);
  if (r.withoutRecipient !== undefined && (left || r.withoutRecipient)) parts.push(`${count(r.withoutRecipient, "alert")} with nobody`);
  return parts.join(" · ");
}
