import { msg, type T } from "../i18n/translate.ts";

/** How a clinician's primary flag reads. A PENDING row flagged primary is a proposal: nothing changes until the patient accepts. */
export interface PrimaryMarker {
  label: string;
  tone: "info" | "neutral";
}

/** "Primary" on an ACTIVE primary, "Proposed as primary" on a PENDING proposal, null otherwise. */
export function primaryMarker(row: { status: string; isPrimary: boolean }, t: T): PrimaryMarker | null {
  if (!row.isPrimary) return null;
  if (row.status === "ACTIVE") return { label: t("Primary"), tone: "info" };
  if (row.status === "PENDING") return { label: t("Proposed as primary"), tone: "neutral" };
  return null;
}

/** "Make primary" once the patient accepted this clinician, "Propose as primary" while they have not. */
export const primaryActionLabel = (status: string, t: T): string => (status === "PENDING" ? t("Propose as primary") : t("Make primary"));

/** The API reports that the patient has no ACTIVE primary clinician: shown as a warning under the patient's name. */
export const hasNoPrimaryWarning = (patientHasPrimary: boolean | undefined): boolean => patientHasPrimary === false;

export const NO_PRIMARY_LABEL = msg("No primary clinician");
export const PROPOSE_CHECKBOX_LABEL = msg("Propose this clinician as the patient's primary clinician");
export const PROPOSE_HINT = msg("The current primary clinician stays in place until the patient accepts.");
export const END_PRIMARY_NOTE = msg(
  "If this is the primary clinician, the longest-standing active clinician takes over; if there is none, the patient is shown as having no primary clinician.",
);

/** The toast after "Make primary" or "Propose as primary": a proposal changes nothing for the patient until they accept. */
export const primarySuccessMessage = (status: string, t: T): string =>
  status === "PENDING" ? t("Proposed as primary. The current primary clinician stays until the patient accepts.") : t("Primary clinician updated");
