/**
 * What the API says about a refused field (`errors[]`: a dotted path and a stable code, see synq_backend
 * docs/validation/error-codes.md), in the words an administrator reads. An unknown code gets GENERIC, never the API's text.
 * No path aliases and no browser globals: this file is tested with `node --test` (src/lib/field-errors.test.mjs).
 */
import { msg, type T } from "../i18n/translate.ts";

export interface FieldError {
  field: string;
  code: string;
}

/** The `errors` list of a refusal body, keeping only well-formed entries. */
export function fieldErrorsOf(body: unknown): FieldError[] {
  const list = body && typeof body === "object" ? (body as { errors?: unknown }).errors : undefined;
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    const entry = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    return typeof entry.field === "string" && typeof entry.code === "string" ? [{ field: entry.field, code: entry.code }] : [];
  });
}

export const GENERIC = msg("Check this value and try again.");

const MESSAGES: Record<string, string> = {
  isNotEmpty: msg("This field is required."),
  maxLength: msg("This text is too long."),
  minLength: msg("This text is too short."),
  isEmail: msg("Enter a valid email address."),
  isPhone: msg("Enter a valid phone number with its country code (for example +971 50 123 4567)."),
  phoneCountryRequired: msg("Start the number with the country code, for example +971."),
  phoneNotPossible: msg("This number has the wrong number of digits for its country."),
  phoneNotValid: msg("This number does not exist in its country. Check it."),
  isDateString: msg("Enter a date that exists."),
  isTimeZone: msg("Enter a valid IANA time zone, for example Asia/Dubai."),
  taken: msg("Already in use. Choose another."),
  containsNullByte: msg("This text contains a character that cannot be saved."),
  notEligible: msg("This person cannot take this on. Choose another clinician."),
  inPast: msg("This date is in the past."),
  licenceExpired: msg("This clinician's licence is expired or ends before the shift does."),
  away: msg("This clinician is away during this period."),
};

/** The sentence for an API field code. */
export const fieldMessage = (code: string | undefined, t: T): string => t((code && MESSAGES[code]) || GENERIC);

/** The first error the API gave for `field` (or a path below it). */
export const errorFor = (errors: readonly FieldError[], field: string): FieldError | undefined =>
  errors.find((e) => e.field === field || e.field.startsWith(`${field}.`));

/**
 * No answer in time, no connection, or a gateway error: the change may have been saved, so it is not safe to assume it was not.
 * SESSION_UNAVAILABLE is the exception: the back office never sent the request, so nothing was saved.
 */
export const outcomeUnknown = (status: number, code?: string): boolean =>
  code !== "SESSION_UNAVAILABLE" && (status === 0 || status === 502 || status === 503 || status === 504);
