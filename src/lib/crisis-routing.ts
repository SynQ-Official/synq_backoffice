import { msg, type T } from "../i18n/translate.ts";

/** Why an open crisis is held by nobody, as the API answers it (routing.reason). */
export type UnroutedReason = "ANONYMOUS_SESSION" | "NO_CLINICIAN" | "NO_SAFETY_CONSENT" | "NOBODY_AVAILABLE";

/** The routing of an open crisis: `reason` is absent while a clinician holds it. */
export interface CrisisRouting {
  clinicalAlertId: string | null;
  routedToId: string | null;
  unrouted: boolean;
  reason?: UnroutedReason | null;
}

const MESSAGES: Record<UnroutedReason, string> = {
  ANONYMOUS_SESSION: msg("No clinical alert was routed: the session was anonymous."),
  NO_CLINICIAN: msg("No clinical alert was routed: this patient has no clinician. Use “Propose an assignment”."),
  NO_SAFETY_CONSENT: msg(
    "No clinical alert was routed: the patient has not agreed to share safety alerts with their clinicians. Contact the patient through your emergency procedure.",
  ),
  NOBODY_AVAILABLE: msg(
    "No clinician holds this alert: the patient's clinicians were away or unavailable. Check coverage, then escalate again or reassign.",
  ),
};

const GENERIC = msg("No clinician holds this crisis yet.");

export function unroutedMessage(reason: string | null | undefined, t: T): string {
  return t(reason && Object.prototype.hasOwnProperty.call(MESSAGES, reason) ? MESSAGES[reason as UnroutedReason] : GENERIC);
}

/**
 * The drawer's warning for the crisis on screen: only its own routing, as the last GET (or the refetch after an
 * escalation) returned it. A closed crisis has no routing, so it never warns.
 */
export function routingWarning(shown: { routing?: CrisisRouting | null } | undefined, t: T): string | null {
  const routing = shown?.routing;
  if (!routing?.unrouted) return null;
  return unroutedMessage(routing.reason, t);
}

/** The escalation toast. A null routing means the crisis closed at the same instant: nothing about routing is known. */
export function escalationToast(routing: CrisisRouting | null | undefined, t: T): string {
  if (!routing) return t("Crisis escalated");
  return routing.unrouted ? t("Crisis escalated, but no clinician could be routed") : t("Crisis escalated and routed to a clinician");
}
