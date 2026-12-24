export interface ClinicDraft {
  name: string;
  country: string;
  timezone: string;
  /** Already checked and normalised by the form ("" when empty). */
  emergencyNumber: string;
}

/** Sent to the API. `null` clears a stored emergency number (update only); `undefined` leaves the field out (create). */
export interface ClinicPayloadInput {
  name: string;
  country: string;
  timezone?: string;
  emergencyNumber?: string | null;
}

export type ClinicPayload = { ok: true; input: ClinicPayloadInput } | { ok: false; field: "timezone"; message: string };

/**
 * The request for a clinic form. An emptied emergency number is cleared on edit (null) and left out on create. An emptied
 * timezone is an error on edit (the column is not nullable) and left out on create, where the API keeps UTC.
 */
export function clinicPayload(draft: ClinicDraft, editing: boolean): ClinicPayload {
  const name = draft.name.trim();
  const country = draft.country.trim();
  const timezone = draft.timezone.trim();
  if (editing && !timezone) return { ok: false, field: "timezone", message: "Timezone is required." };

  const number = draft.emergencyNumber.trim();
  const emergencyNumber = number || (editing ? null : undefined);
  return { ok: true, input: { name, country, timezone: timezone || undefined, emergencyNumber } };
}
