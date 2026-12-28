import type { T } from "../i18n/translate.ts";

export interface ClinicDraft {
  name: string;
  country: string;
  timezone: string;
  /** Already checked and normalised by the form ("" when empty). */
  emergencyNumber: string;
  /** Whole minutes as typed ("" = technical default). */
  crisisResponseMinutes: string;
  /** Whole hours as typed ("" = technical default). */
  alertResponseHours: string;
  /** Delay of a text to review, whole hours as typed ("" = technical default). */
  reviewResponseHours: string;
}

/** Sent to the API. `null` clears a stored value (update only); `undefined` leaves the field out (create). */
export interface ClinicPayloadInput {
  name: string;
  /** Sent on create only: a clinic never changes country. */
  country?: string;
  timezone?: string;
  emergencyNumber?: string;
  crisisResponseMinutes?: number | null;
  alertResponseHours?: number | null;
  reviewResponseHours?: number | null;
}

export type ClinicPayloadField = "timezone" | "crisisResponseMinutes" | "alertResponseHours" | "reviewResponseHours";
export type ClinicPayload = { ok: true; input: ClinicPayloadInput } | { ok: false; field: ClinicPayloadField; message: string };

/** Empty = null (technical default). Otherwise a whole number of at least 1, or null with the reason to show. */
export function parseWholeNumber(raw: string): { ok: true; value: number | null } | { ok: false } {
  const text = raw.trim();
  if (text === "") return { ok: true, value: null };
  if (!/^\d+$/.test(text) || Number(text) < 1) return { ok: false };
  return { ok: true, value: Number(text) };
}

/**
 * The request for a clinic form. Editing never sends the country, and sends a number only for a clinic that has none (the
 * form leaves it empty otherwise): the API refuses to change either. An emptied
 * timezone is an error on edit (the column is not nullable) and left out on create, where the API keeps UTC. An emptied
 * response delay is restored to the technical default on edit (null) and left out on create.
 */
export function clinicPayload(draft: ClinicDraft, editing: boolean, t: T): ClinicPayload {
  const name = draft.name.trim();
  const country = draft.country.trim();
  const timezone = draft.timezone.trim();
  if (editing && !timezone) return { ok: false, field: "timezone", message: t("Timezone is required.") };

  const crisis = parseWholeNumber(draft.crisisResponseMinutes);
  if (!crisis.ok) return { ok: false, field: "crisisResponseMinutes", message: t("Enter whole minutes (1 or more), or leave it empty.") };
  const alerts = parseWholeNumber(draft.alertResponseHours);
  if (!alerts.ok) return { ok: false, field: "alertResponseHours", message: t("Enter whole hours (1 or more), or leave it empty.") };
  const reviews = parseWholeNumber(draft.reviewResponseHours);
  if (!reviews.ok) return { ok: false, field: "reviewResponseHours", message: t("Enter whole hours (1 or more), or leave it empty.") };

  const number = draft.emergencyNumber.trim();
  const emergencyNumber = number || undefined;
  // Create leaves an empty delay out (the API keeps the default); edit sends null to restore it.
  const delays = editing
    ? { crisisResponseMinutes: crisis.value, alertResponseHours: alerts.value, reviewResponseHours: reviews.value }
    : {
        ...(crisis.value !== null && { crisisResponseMinutes: crisis.value }),
        ...(alerts.value !== null && { alertResponseHours: alerts.value }),
        ...(reviews.value !== null && { reviewResponseHours: reviews.value }),
      };
  return { ok: true, input: { name, ...(!editing && { country }), timezone: timezone || undefined, ...(emergencyNumber && { emergencyNumber }), ...delays } };
}
