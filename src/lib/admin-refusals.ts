/**
 * Administrator wording for the refusals that carry a stable code and a count. Other codes return null and keep the API's message.
 * No path aliases and no browser globals: tested with `node --test` (src/lib/admin-refusals.test.mjs).
 */
import type { T } from "../i18n/translate.ts";

export interface Refusal {
  title: string;
  description: string;
}

const countOf = (payload: unknown, key: string): number => {
  const value = payload && typeof payload === "object" ? (payload as Record<string, unknown>)[key] : undefined;
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
};

export function refusalFor(code: string | undefined, payload: unknown, t: T): Refusal | null {
  switch (code) {
    case "CLINIC_REQUIRED":
      return { title: t("Choose a clinic first"), description: t("A clinician needs a clinic before they can be active. Pick one, then try again.") };
    case "CLINIC_SUSPENDED":
      return { title: t("This clinic is suspended"), description: t("No clinician can be activated or moved into a suspended clinic. Reopen the clinic or choose another one.") };
    case "PATIENTS_STILL_IN_CLINIC": {
      const assignments = countOf(payload, "assignments");
      const openAlerts = countOf(payload, "openAlerts");
      return {
        title: t("Work still open in this clinic"),
        description: t("Move {assignments} and {alerts} before changing clinic.", {
          assignments: t.n(assignments, "{count} patient assignment", "{count} patient assignments"),
          alerts: t.n(openAlerts, "{count} open alert", "{count} open alerts"),
        }),
      };
    }
    case "CRISIS_WITHOUT_RECIPIENT": {
      const count = countOf(payload, "count");
      return {
        title: t("Cover cannot be cancelled"),
        description: t.n(count, "{count} crisis would have no clinician left to receive it. Assign cover first, then cancel.", "{count} crises would have no clinician left to receive them. Assign cover first, then cancel."),
      };
    }
    default:
      return null;
  }
}
