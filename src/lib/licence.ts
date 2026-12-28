// Pure helpers for the licence verification and the coverage booking (tested with node --test, no path aliases).

import type { T } from "../i18n/translate.ts";

/** A calendar day as YYYY-MM-DD in the local zone: the form a date input uses. */
function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The earliest expiry an administrator may enter: tomorrow. */
export function minExpiryDate(today: Date = new Date()): string {
  return localDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
}

/** Refusal for an expiry date that is not after today. An empty date means unknown and is allowed. */
export function expiryError(value: string, today: Date | undefined, t: T): string | null {
  if (!value) return null;
  return value <= localDay(today ?? new Date()) ? t("The expiry date must be in the future.") : null;
}

/** The toast after a verification: it says so when the account stayed suspended or deactivated. */
export function verifiedMessage(status: string | undefined, t: T): string {
  if (status === "SUSPENDED") return t("Licence recorded. The account is still suspended: reactivate it from the Psychologists page, with a reason.");
  if (status === "DEACTIVATED") return t("Licence recorded. The account is still deactivated: reactivate it from the Psychologists page, with a reason.");
  return t("License verification recorded");
}
