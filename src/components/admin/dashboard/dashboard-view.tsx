"use client";

import { msg } from "@/i18n/translate";
import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import {
  Activity,
  AlertOctagon,
  CircleDollarSign,
  RefreshCw,
  Stethoscope,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { BreakdownBarChart } from "@/components/admin/charts/breakdown-bar-chart";
import { ChartCard } from "@/components/admin/charts/chart-card";
import { countsToBreakdown, groupByToCounts, sumCounts } from "@/components/admin/charts/transform";
import { DateRangeFilter, type DateRangeValue } from "@/components/admin/shared/filters";
import { PageHeader, SectionHeader } from "@/components/admin/shared/page-header";
import { MetricCard, StatCard, StatGrid } from "@/components/admin/shared/stat-card";
import { useAdminSession } from "@/components/admin/providers/admin-session-provider";
import { invalidateQueries, useApiQuery } from "@/hooks/admin/use-api-query";
import { dashboardApi } from "@/lib/api/dashboard";
import { diagnosticsApi } from "@/lib/api/diagnostics";
import { DISEASE_LABELS, RISK_META } from "@/lib/constants/status";
import {
  formatCompact,
  formatNumber,
  formatPercent,
  formatRatio,
  isoDaysAgo,
} from "@/lib/formatters";
import { RISK_LEVELS } from "@/types/admin";
import {
  OpenAlertsPanel,
  PendingCrisesPanel,
} from "./operations-panels";
import { AttentionBanner } from "./attention-banner";
import { useT } from "@/i18n/I18nProvider";

function OverviewSection({ range }: { range: DateRangeValue }) {
  const t = useT();
  const stats = useApiQuery(["dashboard", "stats"], dashboardApi.stats);
  const kpis = useApiQuery(["dashboard", "kpis"], dashboardApi.kpis);
  const activity = useApiQuery(["dashboard", "user-activity"], dashboardApi.userActivity);
  const risk = useApiQuery(["dashboard", "risk-overview"], dashboardApi.riskOverview);
  const diag = useApiQuery(["diagnostics", "stats", range], () => diagnosticsApi.stats(range));

  const s = stats.data;
  const k = kpis.data;
  const a = activity.data;

  const riskCounts = groupByToCounts(risk.data?.byRiskLevel, "riskLevel");
  const riskRows = countsToBreakdown(riskCounts, {
    order: [...RISK_LEVELS, "NONE"],
    labels: { ...RISK_META, NONE: msg("Not assessed") },
    colors: { ...RISK_META, NONE: "var(--status-neutral)" },
  });
  const profileCounts = groupByToCounts(risk.data?.byProfile, "detectedDisease");
  const profileRows = countsToBreakdown(profileCounts, {
    order: ["ADHD", "BIPOLAR", "SCHIZOPHRENIA", "NONE"],
    labels: DISEASE_LABELS,
    colors: { NONE: "var(--status-neutral)" },
  });
  const translated = <R extends { label: string }>(rows: R[]) => rows.map((r) => ({ ...r, label: t(r.label) }));
  const criticalPending = s?.criticalCrisesPending ?? 0;

  return (
    <div className="space-y-6">
      <StatGrid>
        <StatCard
          label={t("Total users")}
          icon={Users}
          href="/admin/users"
          loading={stats.isLoading} error={stats.error} onRetry={stats.refetch}
          value={formatCompact(s?.totalUsers)}
          hint={s ? t("{count} accounts with active status", { count: formatNumber(s.activeUsers) }) : undefined}
        />
        <StatCard
          label={t("Active users · 7 days")}
          icon={Activity}
          href="/admin/users?last_active_days=7"
          loading={activity.isLoading} error={activity.error} onRetry={activity.refetch}
          value={formatCompact(a?.activeUsers7d)}
          hint={a ? t("{percent} of all users", { percent: formatPercent(a.retentionRate) }) : undefined}
        />
        <StatCard
          label={t("Diagnostic completion")}
          icon={Stethoscope}
          href="/admin/diagnostics"
          emphasis="success"
          loading={diag.isLoading} error={diag.error} onRetry={diag.refetch}
          value={formatRatio(diag.data?.completionRate)}
          hint={diag.data ? t("{count} Mira sessions in period", { count: formatNumber(diag.data.total) }) : undefined}
        />
        <StatCard
          label={t("Critical crises pending")}
          icon={AlertOctagon}
          emphasis={criticalPending > 0 ? "danger" : "success"}
          live={criticalPending > 0}
          href="/admin/crisis-events?severity=CRITICAL"
          loading={stats.isLoading} error={stats.error} onRetry={stats.refetch}
          value={formatNumber(s?.criticalCrisesPending)}
          hint={s ? t("{count} crises detected today", { count: formatNumber(s.todayCrises) }) : undefined}
        />
      </StatGrid>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <MetricCard label={t("Sessions today")} value={formatNumber(s?.todaySessions)} />
        <MetricCard label={t("Sessions · 7 days")} value={formatNumber(a?.sessionsPerWeek)} />
        <MetricCard label={t("New users · 30 days")} value={formatNumber(k?.newUsers30d)} />
        <MetricCard
          label={t("Crises handled · 30 days")}
          value={formatPercent(k?.crisisResolutionRate)}
          hint={t("Share with a handling time")}
        />
        <MetricCard
          label={t("Avg. time to handle")}
          value={k ? `${formatNumber(k.avgSlaMinutes, 1)} min` : "—"}
          hint={k ? (k.slaMet ? t("Within {count} min SLA", { count: k.slaTarget }) : t("Above {count} min SLA", { count: k.slaTarget })) : undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard
          title={t("Patient risk distribution")}
          description={t("Users by latest Mira risk level")}
          isLoading={risk.isLoading}
          error={risk.error}
          onRetry={risk.refetch}
          isEmpty={sumCounts(riskCounts) === 0}
          table={{ columns: [t("Risk level"), t("Users")], rows: riskRows.map((r) => [t(r.label), formatNumber(r.value)]) }}
        >
          <BreakdownBarChart data={translated(riskRows)} valueLabel={t("Users")} total={sumCounts(riskCounts)} />
        </ChartCard>
        <ChartCard
          title={t("Detected orientation")}
          description={t("Users by Mira orientation")}
          isLoading={risk.isLoading}
          error={risk.error}
          onRetry={risk.refetch}
          isEmpty={sumCounts(profileCounts) === 0}
          table={{ columns: [t("Orientation"), t("Users")], rows: profileRows.map((r) => [t(r.label), formatNumber(r.value)]) }}
        >
          <BreakdownBarChart data={translated(profileRows)} valueLabel={t("Users")} total={sumCounts(profileCounts)} />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <PendingCrisesPanel />
        <OpenAlertsPanel />
      </div>
    </div>
  );
}

const AUTO_REFRESH_MS = 60_000;
const AUTO_KEY = "vm-dashboard-auto-refresh";

function greeting(date: Date): string {
  const h = date.getHours();
  return h < 12 ? msg("Good morning") : h < 18 ? msg("Good afternoon") : msg("Good evening");
}

export function DashboardView() {
  const t = useT();
  const { can, admin } = useAdminSession();
  const [range, setRange] = useState<DateRangeValue>({ from: isoDaysAgo(30) });
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(() => new Date());
  const [auto, setAuto] = useState(() => {
    try {
      return localStorage.getItem(AUTO_KEY) === "1";
    } catch {
      return false;
    }
  });
  const showOverview = can("dashboard.overview");

  const refresh = useCallback((quiet = false) => {
    if (!quiet) setRefreshing(true);
    invalidateQueries("dashboard", "diagnostics", "crisis-events", "clinical-alerts", "users");
    setUpdatedAt(new Date());
    if (!quiet) setTimeout(() => setRefreshing(false), 600);
  }, []);

  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh(true);
    }, AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, [auto, refresh]);

  const toggleAuto = (value: boolean) => {
    setAuto(value);
    try {
      localStorage.setItem(AUTO_KEY, value ? "1" : "0");
    } catch {
      // storage unavailable
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Operations overview")}
        description={
          <>
            {t(greeting(updatedAt))}
            {admin.firstName ? `, ${admin.firstName}` : ""}.{" "}
            {t("Patient safety, engagement and diagnostics at a glance.")}
          </>
        }
        meta={
          <span className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className={auto ? "size-1.5 rounded-full bg-success" : "size-1.5 rounded-full bg-subtle-foreground"} aria-hidden />
              {t("Updated {time}", { time: format(updatedAt, "HH:mm") })}
            </span>
            <label className="flex cursor-pointer items-center gap-2">
              <Switch checked={auto} onCheckedChange={toggleAuto} aria-label={t("Auto-refresh every minute")} className="scale-90" />
              {t("Auto-refresh")}
            </label>
          </span>
        }
        actions={
          <>
            {showOverview && <DateRangeFilter value={range} onChange={setRange} allLabel={t("All time")} />}
            <Button variant="outline" size="sm" onClick={() => refresh()} disabled={refreshing}>
              <RefreshCw className={refreshing ? "animate-spin" : undefined} /> {t("Refresh")}
            </Button>
          </>
        }
      />
      {showOverview && <AttentionBanner />}
      {showOverview && <OverviewSection range={range} />}
    </div>
  );
}
