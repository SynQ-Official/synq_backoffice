import type { ClinicalAlert } from "@/types/admin";

/**
 * Mirrors the backend rules of PATCH /admin/clinical-alerts/:id/dismiss (ClinicalAlertsService.dismiss): only an open
 * alert that no clinician holds and that no crisis event owns can be closed from here. Anything else is refused (409),
 * so the action is hidden for it instead of offered and failed.
 */
export function canDismissAlert(alert: Pick<ClinicalAlert, "status" | "routedToId" | "crisisEventId">): boolean {
  return alert.status !== "RESOLVED" && alert.status !== "DISMISSED" && alert.routedToId === null && alert.crisisEventId === null;
}
