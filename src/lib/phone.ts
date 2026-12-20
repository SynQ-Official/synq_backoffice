import { parsePhoneNumberFromString } from "libphonenumber-js/max";

/**
 * A phone typed in a Backoffice form, checked with the API's own numbering-plan rules (strict `max` metadata) and turned into
 * what the API stores. There is no country selector here, so a number must be international (+ or 00). An emergency number may
 * also be a short code (190, 112), stored as typed; a person's number never is.
 */
export type PhoneCode = "isPhone" | "phoneCountryRequired" | "phoneNotPossible" | "phoneNotValid";
export type PhoneVerdict = { ok: true; phone: string } | { ok: false; code: PhoneCode };

const ALLOWED = /^\+?[\p{Nd} ().-]+$/u;
const SHORT_CODE = /^\p{Nd}{3,6}$/u;
const MAX_LENGTH = 32;

// Arabic-Indic, extended Arabic-Indic and full-width digits to ASCII, as the API stores a short code.
const toAsciiDigits = (value: string) => value.replace(/[\u0660-\u0669\u06F0-\u06F9\uFF10-\uFF19]/g, (c) => String(c.codePointAt(0)! & 0xf));

/** Horizontal spaces become plain spaces and invisible format marks (direction marks, joiners) go: as the API reads a pasted number. */
const clean = (value: string) => value.replace(/[\t\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, " ").replace(/\p{Cf}/gu, "").trim();

export function checkPhone(raw: string, kind: "contact" | "emergency"): PhoneVerdict {
  const value = clean(raw);
  if (value.length > MAX_LENGTH || !ALLOWED.test(value) || !/\p{Nd}/u.test(value)) return { ok: false, code: "isPhone" };
  if (kind === "emergency" && SHORT_CODE.test(value)) return { ok: true, phone: toAsciiDigits(value) };
  const international = /^(?:00|٠٠|۰۰)/.test(value) ? `+${value.slice(2)}` : value;
  if (!international.startsWith("+")) return { ok: false, code: "phoneCountryRequired" };
  const parsed = parsePhoneNumberFromString(international);
  if (!parsed) return { ok: false, code: "isPhone" };
  if (!parsed.isPossible()) return { ok: false, code: "phoneNotPossible" };
  return parsed.isValid() ? { ok: true, phone: parsed.number } : { ok: false, code: "phoneNotValid" };
}
