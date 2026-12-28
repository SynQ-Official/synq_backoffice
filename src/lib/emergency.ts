import { msg, type T } from "../i18n/translate.ts";

/** Every emergency operation needs a written justification: the API refuses fewer than 10 or more than 1000 characters. */
export const REASON_MIN = 10;
export const REASON_MAX = 1000;

/** What to tell the administrator about a justification, or null when it is acceptable. Mirrors the API rule. */
export function reasonError(text: string, t: T): string | null {
  const length = text.trim().length;
  if (length === 0) return t("A reason is required.");
  if (length < REASON_MIN) return t("Write at least {min} characters ({length}/{min}).", { min: REASON_MIN, length });
  if (length > REASON_MAX) return t("At most {max} characters.", { max: REASON_MAX });
  return null;
}

const ABSENCE_LABELS: Record<string, string> = { LEAVE: msg("On leave"), TRAVEL: msg("Travelling"), UNAVAILABLE: msg("Unavailable") };

/** "On leave", "Travelling"…: how a clinician's current absence reads. Unknown kinds fall back to "Away". */
export const absenceLabel = (kind: string, t: T): string => t(ABSENCE_LABELS[kind] ?? msg("Away"));

/** The patient as shown in lists: nickname and platform number, never the e-mail. */
export const patientLabel = (user: { nickname: string; patientNumber: number }): string => `${user.nickname} · #${user.patientNumber}`;

/** Which steps of an open case are already done: a case can be transferred once and an SOS raised once. */
export function caseSteps(emergency: { transferredAt: string | null; crisisEventId: string | null }): { transferred: boolean; sosRaised: boolean } {
  return { transferred: emergency.transferredAt !== null, sosRaised: emergency.crisisEventId !== null };
}
