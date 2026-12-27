/**
 * Administrator wording for the refusals that carry a stable code and a count. Other codes return null and keep the API's message.
 * No path aliases and no browser globals: tested with `node --test` (src/lib/admin-refusals.test.mjs).
 */
export interface Refusal {
  title: string;
  description: string;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const countOf = (payload: unknown, key: string): number => {
  const value = payload && typeof payload === "object" ? (payload as Record<string, unknown>)[key] : undefined;
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
};

export function refusalFor(code: string | undefined, payload?: unknown): Refusal | null {
  switch (code) {
    case "CLINIC_REQUIRED":
      return { title: "Choose a clinic first", description: "A clinician needs a clinic before they can be active. Pick one, then try again." };
    case "CLINIC_SUSPENDED":
      return { title: "This clinic is suspended", description: "No clinician can be activated or moved into a suspended clinic. Reopen the clinic or choose another one." };
    case "PATIENTS_STILL_IN_CLINIC": {
      const assignments = countOf(payload, "assignments");
      const openAlerts = countOf(payload, "openAlerts");
      return {
        title: "Work still open in this clinic",
        description: `Move ${plural(assignments, "patient assignment", "patient assignments")} and ${plural(openAlerts, "open alert", "open alerts")} before changing clinic.`,
      };
    }
    case "CRISIS_WITHOUT_RECIPIENT": {
      const count = countOf(payload, "count");
      return {
        title: "Cover cannot be cancelled",
        description: `${plural(count, "crisis would", "crises would")} have no clinician left to receive ${count === 1 ? "it" : "them"}. Assign cover first, then cancel.`,
      };
    }
    default:
      return null;
  }
}
