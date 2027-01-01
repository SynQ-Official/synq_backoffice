import type { T } from "../i18n/translate.ts";

/** One open alert that blocks a clinician from leaving the clinical roles: ids, labels and the patient code only. */
export interface OpenAlertRef {
  id: string;
  type: string;
  severity: string;
  status: string;
  triggeredAt: string;
  patientCode: string;
}

/** The OPEN_ALERTS 409 payload: the total open alerts and the first ones (at most 50). */
export interface OpenAlerts {
  total: number;
  alerts: OpenAlertRef[];
}

const isAlertRef = (value: unknown): value is OpenAlertRef => {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return ["id", "type", "severity", "status", "triggeredAt", "patientCode"].every((key) => typeof row[key] === "string");
};

/** Reads the OPEN_ALERTS payload safely: an unknown shape gives no alerts, and malformed entries are dropped. */
export function openAlertsOf(payload: unknown): OpenAlerts {
  if (!payload || typeof payload !== "object") return { total: 0, alerts: [] };
  const body = payload as Record<string, unknown>;
  const alerts = Array.isArray(body.alerts) ? body.alerts.filter(isAlertRef).map((row) => ({
    id: row.id,
    type: row.type,
    severity: row.severity,
    status: row.status,
    triggeredAt: row.triggeredAt,
    patientCode: row.patientCode,
  })) : [];
  const total = typeof body.total === "number" && Number.isFinite(body.total) ? body.total : alerts.length;
  return { total, alerts };
}

const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);

/** The success toast of a clinician update: the handover counts are named only when they are not zero. */
export function roleChangeToast(result: { primariesHandedOver?: unknown; patientsWithoutPrimary?: unknown }, t: T): string {
  const handed = count(result.primariesHandedOver);
  const without = count(result.patientsWithoutPrimary);
  return [
    t("Clinician updated"),
    ...(handed > 0 ? [t("{count} patient(s) passed to another clinician", { count: handed })] : []),
    ...(without > 0 ? [t("{count} patient(s) without a primary clinician", { count: without })] : []),
  ].join(" · ");
}
