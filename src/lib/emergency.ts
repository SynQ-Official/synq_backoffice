/** Every emergency operation needs a written justification: the API refuses fewer than 10 or more than 1000 characters. */
export const REASON_MIN = 10;
export const REASON_MAX = 1000;

/** What to tell the administrator about a justification, or null when it is acceptable. Mirrors the API rule. */
export function reasonError(text: string): string | null {
  const length = text.trim().length;
  if (length === 0) return "A reason is required.";
  if (length < REASON_MIN) return `Write at least ${REASON_MIN} characters (${length}/${REASON_MIN}).`;
  if (length > REASON_MAX) return `At most ${REASON_MAX} characters.`;
  return null;
}

const ABSENCE_LABELS: Record<string, string> = { LEAVE: "On leave", TRAVEL: "Travelling", UNAVAILABLE: "Unavailable" };

/** "On leave", "Travelling"…: how a clinician's current absence reads. Unknown kinds fall back to "Away". */
export const absenceLabel = (kind: string): string => ABSENCE_LABELS[kind] ?? "Away";

/** The patient as shown in lists: nickname and platform number, never the e-mail. */
export const patientLabel = (user: { nickname: string; patientNumber: number }): string => `${user.nickname} · #${user.patientNumber}`;

/** Which steps of an open case are already done: a case can be transferred once and an SOS raised once. */
export function caseSteps(emergency: { transferredAt: string | null; crisisEventId: string | null }): { transferred: boolean; sosRaised: boolean } {
  return { transferred: emergency.transferredAt !== null, sosRaised: emergency.crisisEventId !== null };
}
