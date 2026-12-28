/**
 * Decisions for the work counters. A counter that failed is never a 0 and never green: it is an error with no number.
 */

import type { T } from "../i18n/translate.ts";

export type CounterState = "loading" | "error" | "ok";

export interface CounterOutcome {
  state: CounterState;
  /** The total once loaded; null while loading and after a failure. */
  value: number | null;
}

/** What useApiQuery returns for a list query (only the total of a limit=1 list matters here). */
export interface CounterQuery {
  data?: { total: number };
  error?: unknown;
  isLoading?: boolean;
}

/** An error wins over data: useApiQuery keeps the last number after a failed refresh. */
export function readCounter(query: CounterQuery): CounterOutcome {
  if (query.error) return { state: "error", value: null };
  if (query.data) return { state: "ok", value: query.data.total };
  return { state: "loading", value: null };
}

export type AttentionState = "loading" | "error" | "clear" | "items";

/**
 * The attention banner. An error on any counter is shown even beside known items, and never reads as "all clear".
 * `itemCount` is the number of items the known counters give.
 */
export function attentionState(counters: CounterOutcome[], itemCount: number): AttentionState {
  if (counters.some((counter) => counter.state === "error")) return "error";
  if (counters.some((counter) => counter.state === "loading")) return "loading";
  return itemCount > 0 ? "items" : "clear";
}

export interface AttentionCounters {
  critical: CounterOutcome;
  pending: CounterOutcome;
  crisisBreached: CounterOutcome;
  unrouted: CounterOutcome;
  alertBreached: CounterOutcome;
}

export interface AttentionItem {
  key: string;
  count: number;
  label: string;
  href: string;
  tone: "danger" | "warning";
}

const known = (counter: CounterOutcome) => (counter.state === "ok" ? (counter.value ?? 0) : 0);

/**
 * What the attention banner lists. A failed counter adds no item (its number is unknown); the pending items fall back to
 * the plain pending total when only the critical split is missing.
 */
export function attentionItems(counters: AttentionCounters, t: T): AttentionItem[] {
  const items: AttentionItem[] = [];
  const { critical, pending, crisisBreached, unrouted, alertBreached } = counters;
  if (known(critical) > 0)
    items.push({ key: "critical", count: known(critical), label: t("critical crises pending"), href: "/admin/crisis-events?severity=CRITICAL", tone: "danger" });
  if (pending.state === "ok") {
    if (critical.state === "ok") {
      if (known(pending) - known(critical) > 0)
        items.push({ key: "pending", count: known(pending) - known(critical), label: t("other crises pending"), href: "/admin/crisis-events", tone: "warning" });
    } else if (known(pending) > 0) {
      items.push({ key: "pending", count: known(pending), label: t("crises pending"), href: "/admin/crisis-events", tone: "warning" });
    }
  }
  if (known(crisisBreached) > 0)
    items.push({ key: "c-sla", count: known(crisisBreached), label: t("crises past SLA"), href: "/admin/crisis-events?status=&sla_breached=true&open=true", tone: "danger" });
  if (known(unrouted) > 0)
    items.push({ key: "unrouted", count: known(unrouted), label: t("unrouted alerts"), href: "/admin/clinical-alerts?status=&unrouted=true&open=true", tone: "warning" });
  if (known(alertBreached) > 0)
    items.push({ key: "a-sla", count: known(alertBreached), label: t("alerts past SLA"), href: "/admin/clinical-alerts?status=&sla_breached=true&open=true", tone: "danger" });
  return items;
}

/** Crises still open (pending, in progress or escalated), or null while any of the three is unknown. */
export function openCrisisTotal(pending: CounterOutcome, inProgress: CounterOutcome, escalated: CounterOutcome): number | null {
  if (pending.state !== "ok" || inProgress.state !== "ok" || escalated.state !== "ok") return null;
  return (pending.value ?? 0) + (inProgress.value ?? 0) + (escalated.value ?? 0);
}
