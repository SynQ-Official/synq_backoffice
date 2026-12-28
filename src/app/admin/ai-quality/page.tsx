"use client";

import { useT } from "@/i18n/I18nProvider";
import { msg } from "@/i18n/translate";
import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { PageHeader, SectionHeader } from "@/components/admin/shared/page-header";
import { RequirePermission } from "@/components/admin/shared/permission";
import { StatCard, StatGrid } from "@/components/admin/shared/stat-card";
import { ErrorState } from "@/components/admin/shared/states";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { canToggle, pct, SURFACE_LABEL, surfaceRows, type LuminaSurface } from "@/lib/ai-quality";
import { aiQualityApi } from "@/lib/api/ai-quality";
import { formatNumber } from "@/lib/formatters";

const RELATED = [
  { href: "/admin/model-drift", label: msg("Detection quality (model drift)") },
  { href: "/admin/false-positives", label: msg("False positives") },
  { href: "/admin/diagnostics", label: msg("Mira diagnostics") },
  { href: "/admin/system", label: msg("System health") },
];

/**
 * AI Quality Center (Lumina P2.08): engines and circuit breakers, personalization decisions (fallback / safety-yield
 * rates), patient usefulness and clinician utility, rule switches and the decision trail. No patient identity here.
 */
export default function AiQualityPage() {
  const t = useT();
  const [days, setDays] = useState(7);
  return (
    <RequirePermission permission="analytics.view">
      <div className="space-y-8">
        <PageHeader
          title={t("AI Quality Center")}
          description={t("Supervise Lumina personalization and the AI engines behind it. Safety rules are locked and cannot be switched off.")}
          actions={
            <div role="group" aria-label={t("Period")} className="flex gap-1">
              {[7, 30, 90].map((d) => (
                <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}
                  className={`h-8 rounded-md px-3 text-xs ${days === d ? "bg-primary text-primary-foreground" : "border border-border"}`}>
                  {t("{count} days", { count: d })}
                </button>
              ))}
            </div>
          }
        />
        <Overview days={days} />
        <Rules />
        <Decisions />
        <Card className="p-5">
          <h3 className="text-sm font-semibold">{t("Related supervision")}</h3>
          <ul className="mt-2 flex flex-wrap gap-3 text-sm">
            {RELATED.map((r) => <li key={r.href}><Link className="text-primary underline-offset-2 hover:underline" href={r.href}>{t(r.label)}</Link></li>)}
          </ul>
        </Card>
      </div>
    </RequirePermission>
  );
}

function Overview({ days }: { days: number }) {
  const t = useT();
  const q = useApiQuery(["ai-quality", "overview", days], () => aiQualityApi.overview(days));
  const d = q.data;
  if (q.error) return <Card><ErrorState error={q.error} onRetry={q.refetch} /></Card>;
  const engines = Object.entries(d?.engines.agents ?? {});
  return (
    <section className="space-y-4">
      <SectionHeader title={t("Overview")} description={d ? t("Rule set {version} · last {days} days", { version: d.ruleSetVersion, days: d.days }) : undefined} />
      <StatGrid>
        <StatCard label={t("Decisions")} loading={!d} error={q.error} onRetry={q.refetch} value={formatNumber(d?.decisions.total)} />
        <StatCard label={t("Clinician ratings · useful")} loading={!d} error={q.error} onRetry={q.refetch} value={pct(d?.clinicalUtility.usefulRate)} hint={d ? t("{count} ratings · {rate} incorrect", { count: formatNumber(d.clinicalUtility.ratings), rate: pct(d.clinicalUtility.incorrectRate) }) : undefined} />
        <StatCard label={t("Patient usefulness (activities)")} loading={!d} error={q.error} onRetry={q.refetch} value={d?.patientFeedback.find((f) => f.subject === "ACTIVITY")?.avgUsefulness?.toString() ?? "—"} hint={t("Average rating, 1 to 5")} />
        <StatCard label={t("Rules switched off")} loading={!d} error={q.error} onRetry={q.refetch} value={formatNumber(d?.disabledRules)} emphasis={d && d.disabledRules > 0 ? "danger" : "default"} />
      </StatGrid>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="text-sm font-semibold">{t("Decisions by surface")}</h3>
          {!d ? <Skeleton className="mt-3 h-32" /> : (
            <table className="mt-3 w-full text-sm">
              <thead><tr className="text-xs text-muted-foreground"><th className="text-start font-medium">{t("Surface")}</th><th className="text-end font-medium">{t("Decisions")}</th><th className="text-end font-medium">{t("Fallback")}</th><th className="text-end font-medium">{t("Safety yield")}</th></tr></thead>
              <tbody>
                {surfaceRows(d).map((r) => (
                  <tr key={r.surface} className="border-t border-border">
                    <td className="py-2">{t(r.label)}</td>
                    <td className="text-end">{formatNumber(r.total)}</td>
                    <td className="text-end">{r.warn && <AlertTriangle className="me-1 inline size-3.5 text-warning" aria-label={t("High fallback rate")} />}{pct(r.fallbackRate)}</td>
                    <td className="text-end">{pct(r.safetyYieldRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card className="p-5">
          <h3 className="text-sm font-semibold">{t("Engines")}</h3>
          {!d ? <Skeleton className="mt-3 h-32" /> : (
            <ul className="mt-3 space-y-2 text-sm">
              {engines.map(([name, e]) => {
                const latency = d.engineLatency.find((l) => l.engine === name);
                const state = e.breaker?.open ? msg("Breaker open") : e.health?.ok === false ? msg("Down") : e.ready?.ok === false ? msg("Not ready") : msg("Up");
                return (
                  <li key={name} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium capitalize">{name}</span>
                    <span className="text-xs text-muted-foreground">{e.version?.body?.contract_version ?? "—"}{latency ? ` · ${t("{ms} ms avg over {calls} Lumina calls", { ms: latency.avgLatencyMs ?? "—", calls: latency.calls })}` : ""}</span>
                    <Badge tone={state === "Up" ? "success" : "danger"}>{t(state)}</Badge>
                  </li>
                );
              })}
              {(d.engines.warnings ?? []).map((w) => <li key={w} className="text-xs text-warning">{w}</li>)}
            </ul>
          )}
        </Card>
      </div>
    </section>
  );
}

function Rules() {
  const t = useT();
  const q = useApiQuery(["ai-quality", "rules"], aiQualityApi.rules);
  const toggle = useApiMutation((v: { id: string; enabled: boolean }) => aiQualityApi.setRule(v.id, v.enabled, "Changed from the AI Quality Center"), {
    invalidate: ["ai-quality"],
    successMessage: (_r, v) => (v.enabled ? t("Rule {id} switched on", { id: v.id }) : t("Rule {id} switched off", { id: v.id })),
  });
  if (q.error) return <Card><ErrorState error={q.error} onRetry={q.refetch} /></Card>;
  return (
    <section className="space-y-4">
      <SectionHeader title={t("Personalization rules")} description={t("Enrichment rules can be switched off for review. Every change is recorded in the admin audit log.")} />
      <Card className="divide-y divide-border">
        {!q.data ? <Skeleton className="m-5 h-40" /> : q.data.map((rule) => (
          <div key={rule.id} className="flex items-start justify-between gap-4 p-4">
            <div className="min-w-0">
              <p className="font-mono text-xs">{rule.id}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{t(rule.description)}</p>
            </div>
            {canToggle(rule) ? (
              <Switch aria-label={t("Enable {id}", { id: rule.id })} checked={rule.enabled} disabled={toggle.isPending} onCheckedChange={(enabled) => void toggle.mutate({ id: rule.id, enabled })} />
            ) : (
              <Badge tone="outline"><Lock className="me-1 size-3" aria-hidden />{t("Locked")}</Badge>
            )}
          </div>
        ))}
      </Card>
    </section>
  );
}

function Decisions() {
  const t = useT();
  const [page, setPage] = useState(1);
  const [surface, setSurface] = useState<LuminaSurface | undefined>(undefined);
  const q = useApiQuery(["ai-quality", "decisions", page, surface ?? "all"], () => aiQualityApi.decisions(page, surface), { keepPrevious: true });
  const total = q.data?.meta.total ?? 0;
  if (q.error) return <Card><ErrorState error={q.error} onRetry={q.refetch} /></Card>;
  return (
    <section className="space-y-4">
      <SectionHeader
        title={t("Decision trail")}
        description={t("Why each personalization was produced: rule set, engine and contract versions, fallback and latency. Append-only; no patient identity.")}
        actions={
          <select aria-label={t("Surface")} className="h-8 rounded-md border border-border bg-card px-2 text-xs" value={surface ?? ""}
            onChange={(e) => { setPage(1); setSurface((e.target.value || undefined) as LuminaSurface | undefined); }}>
            <option value="">{t("All surfaces")}</option>
            {(Object.keys(SURFACE_LABEL) as LuminaSurface[]).map((s) => <option key={s} value={s}>{t(SURFACE_LABEL[s])}</option>)}
          </select>
        }
      />
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[48rem] text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              {[t("When"), t("Surface"), t("Mode"), t("Rules fired"), t("Engine / contract"), t("Fallback"), t("Latency")].map((h) => <th key={h} className="px-4 py-2 text-start font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {(q.data?.data ?? []).map((row) => (
              <tr key={row.id} className="border-t border-border align-top">
                <td className="whitespace-nowrap px-4 py-2">{new Date(row.createdAt).toLocaleString(t.locale === "fr" ? "fr-FR" : "en-GB")}</td>
                <td className="px-4 py-2">{t(SURFACE_LABEL[row.surface])}</td>
                <td className="px-4 py-2"><Badge tone={row.mode === "SAFETY_YIELD" ? "warning" : "neutral"}>{row.mode === "SAFETY_YIELD" ? t("Safety yield") : t("Normal")}</Badge></td>
                <td className="px-4 py-2 font-mono text-xs">{row.reasons.join(", ") || "—"}<div className="text-muted-foreground">{row.ruleSetVersion}</div></td>
                <td className="px-4 py-2 text-xs">{row.engine ? `${row.engine} ${row.engineVersion ?? ""} · ${row.contractVersion ?? ""} · ${row.engineRuleVersion ?? ""}` : "—"}</td>
                <td className="px-4 py-2 text-xs">{row.fallback ? <span className="text-warning">{row.fallbackReason ?? t("yes")}</span> : t("No")}</td>
                <td className="px-4 py-2 text-xs">{row.latencyMs === null ? "—" : t("{ms} ms", { ms: row.latencyMs })}</td>
              </tr>
            ))}
            {q.data && q.data.data.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">{t("No decision recorded yet.")}</td></tr>}
          </tbody>
        </table>
      </Card>
      <div className="flex items-center justify-end gap-2 text-xs">
        <button type="button" className="h-8 rounded-md border border-border px-3 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t("Previous")}</button>
        <span>{t("Page {page} · {total} decisions", { page, total: formatNumber(total) })}</span>
        <button type="button" className="h-8 rounded-md border border-border px-3 disabled:opacity-50" disabled={page * 25 >= total} onClick={() => setPage((p) => p + 1)}>{t("Next")}</button>
      </div>
    </section>
  );
}
