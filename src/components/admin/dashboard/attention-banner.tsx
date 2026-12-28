"use client";

import Link from "next/link";
import { ArrowRight, CircleCheck, Siren, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LiveDot } from "@/components/admin/shared/stat-card";
import { useAlertCounts, useCrisisCounts } from "@/hooks/admin/use-queue-counts";
import { attentionItems, attentionState, readCounter } from "@/lib/counters";
import { formatNumber } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/I18nProvider";

/**
 * Top-of-dashboard triage strip: every counter that needs a human now, each
 * linking to the matching pre-filtered queue. Collapses to a calm "all clear",
 * which is never shown while a counter has failed.
 */
export function AttentionBanner() {
  const t = useT();
  const crisis = useCrisisCounts({ live: true });
  const alerts = useAlertCounts({ live: true });
  if (!crisis.enabled && !alerts.enabled) return null;

  const critical = readCounter(crisis.criticalPending);
  const pending = readCounter(crisis.pending);
  const crisisBreached = readCounter(crisis.breached);
  const unrouted = readCounter(alerts.unrouted);
  const alertBreached = readCounter(alerts.breached);
  const counters = [...(crisis.enabled ? [critical, pending, crisisBreached] : []), ...(alerts.enabled ? [unrouted, alertBreached] : [])];

  const items = attentionItems({ critical, pending, crisisBreached, unrouted, alertBreached }, t);

  const state = attentionState(counters, items.length);

  if (state === "loading") return <div className="h-[52px] animate-pulse rounded-xl border bg-card" aria-hidden />;

  if (state === "clear") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-success-border bg-success-soft px-4 py-3 text-[13px] text-success">
        <CircleCheck className="size-4 shrink-0" aria-hidden />
        <span className="font-medium">{t("All clear.")}</span>
        <span className="text-success/80">{t("No pending crisis, unrouted alert or SLA breach right now.")}</span>
      </div>
    );
  }

  const retry = () => {
    const queries = [
      ...(crisis.enabled ? [crisis.criticalPending, crisis.pending, crisis.breached] : []),
      ...(alerts.enabled ? [alerts.unrouted, alerts.breached] : []),
    ];
    queries.forEach((query) => void query.refetch());
  };

  const urgent = items.some((i) => i.tone === "danger");
  return (
    <section
      aria-label={t("Needs attention")}
      className={cn(
        "flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center",
        urgent ? "border-destructive-border bg-destructive-soft" : "border-warning-border bg-warning-soft",
      )}
    >
      {items.length > 0 && (
        <p className={cn("flex shrink-0 items-center gap-2 text-[13px] font-semibold", urgent ? "text-destructive" : "text-warning")}>
          <Siren className="size-4" aria-hidden />
          {t("Needs attention")}
        </p>
      )}
      {items.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item.key}>
              <Link
                href={item.href}
                className="group inline-flex items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5 text-[13px] shadow-xs transition-all hover:border-border-strong hover:shadow-sm"
              >
                <LiveDot tone={item.tone} />
                <span className="font-semibold tabular-nums">{formatNumber(item.count)}</span>
                <span className="text-muted-foreground">{item.label}</span>
                <ArrowRight className="size-3 text-subtle-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {state === "error" && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-[13px] text-warning">
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          <span>{t("Some counters could not be loaded. Check the queues directly.")}</span>
          <Button type="button" variant="outline" size="sm" onClick={retry}>
            {t("Retry")}
          </Button>
        </div>
      )}
    </section>
  );
}
