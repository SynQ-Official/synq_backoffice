/** The open cases of one patient, as GET /admin/users/:id/open-cases answers them: ids, labels and dates only. */
import type { T } from "../i18n/translate.ts";

export interface OpenCrisis {
  id: string;
  status: string;
  severity: string;
  triggerType: string;
  createdAt: string;
}

export interface OpenAlert {
  id: string;
  status: string;
  severity: string;
  type: string;
  triggeredAt: string;
  routedTo: { id: string; firstName: string | null; lastName: string | null } | null;
  crisisEventId: string | null;
}

export interface OpenEmergency {
  id: string;
  createdAt: string;
  transferredAt: string | null;
}

export interface OpenCases {
  crises: OpenCrisis[];
  alerts: OpenAlert[];
  emergencies: OpenEmergency[];
}

export interface OpenCaseCounts {
  crises: number;
  alerts: number;
  emergencies: number;
  total: number;
}

/** Every open case id: the ids the administrator confirms when deleting. */
export function openCaseIds(cases: OpenCases): string[] {
  return [...cases.crises.map((c) => c.id), ...cases.alerts.map((a) => a.id), ...cases.emergencies.map((e) => e.id)];
}

export function openCaseCount(cases: OpenCases): OpenCaseCounts {
  const crises = cases.crises.length;
  const alerts = cases.alerts.length;
  const emergencies = cases.emergencies.length;
  return { crises, alerts, emergencies, total: crises + alerts + emergencies };
}

const hasId = (value: unknown) => typeof value === "object" && value !== null && typeof (value as { id?: unknown }).id === "string";

/**
 * The lists of a 409 OPEN_CASES answer. Any other shape is not read: null, never an empty list,
 * so a broken answer can never look like "no open case".
 */
export function readOpenCasesConflict(payload: unknown): OpenCases | null {
  if (typeof payload !== "object" || payload === null) return null;
  const body = payload as Record<string, unknown>;
  if (body.code !== "OPEN_CASES") return null;
  const { crises, alerts, emergencies } = body;
  if (!Array.isArray(crises) || !Array.isArray(alerts) || !Array.isArray(emergencies)) return null;
  if (![...crises, ...alerts, ...emergencies].every(hasId)) return null;
  return { crises, alerts, emergencies } as OpenCases;
}

/** The success toast of a deletion: the number of open cases it closed is said when there were some. */
export function deletedToastMessage(counts: { closedCrises?: unknown; closedAlerts?: unknown; closedEmergencies?: unknown } | undefined, t: T): string {
  // A missing or non-numeric count is 0: it never shows as NaN.
  const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);
  const closed = counts ? count(counts.closedCrises) + count(counts.closedAlerts) + count(counts.closedEmergencies) : 0;
  if (closed <= 0) return t("Account deleted");
  return t.n(closed, "Account deleted · {count} open case closed", "Account deleted · {count} open cases closed");
}
