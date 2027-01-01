"use client";

import { notificationText } from "@/lib/notification-text";
import { useT } from "@/i18n/I18nProvider";
import { AlertTriangle, CheckCircle2, TrendingDown, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ThresholdMeter } from "@/components/admin/analytics/threshold-meter";
import { ClinicalRulesSection } from "@/components/admin/analytics/clinical-rules-section";
import { BreakdownBarChart } from "@/components/admin/charts/breakdown-bar-chart";
import { ChartCard } from "@/components/admin/charts/chart-card";
import { CATEGORICAL } from "@/components/admin/charts/chart-theme";
import { FalsePositivesSection } from "@/components/admin/analytics/false-positives-section";
import { PageHeader, SectionHeader } from "@/components/admin/shared/page-header";
import { RequirePermission } from "@/components/admin/shared/permission";
import { StatCard, StatGrid } from "@/components/admin/shared/stat-card";
import { ErrorState } from "@/components/admin/shared/states";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { analyticsApi } from "@/lib/api/analytics";
import { formatNumber, parsePercent } from "@/lib/formatters";

const DRIFT_THRESHOLD = 5;

function DriftSection() {
  const t = useT();
  const q = useApiQuery(["analytics", "model-drift"], analyticsApi.modelDrift);
  const d = q.data;
  const rate = parsePercent(d?.crisisRate) ?? 0;
  const delta = d ? d.crisisSessions7d - d.previousPeriodCrisis : 0;

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t("Model drift")}
        description={t("Watches the share of sessions flagged as crisis over the last 7 days. A rate above 5% suggests the detection model may be drifting.")}
      />
      {q.error ? (
        <Card>
          <ErrorState error={q.error} onRetry={q.refetch} />
        </Card>
      ) : (
        <>
          {d ? (
            d.driftDetected ? (
              <div role="alert" className="flex items-start gap-3 rounded-lg border border-destructive-border bg-destructive-soft px-4 py-3">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
                <div>
                  <p className="text-sm font-semibold text-destructive">{t("Drift detected")}</p>
                  <p className="text-[13px] text-destructive/90">{d.alert ? notificationText(d.alert, t) : t("Crisis rate exceeds the drift threshold.")} {t("Review recent crisis events and false positives.")}</p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-lg border border-success-border bg-success-soft px-4 py-3">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
                <div>
                  <p className="text-sm font-semibold text-success">{t("No drift detected")}</p>
                  <p className="text-[13px] text-success/90">{t("The crisis rate is within the expected range for the last 7 days.")}</p>
                </div>
              </div>
            )
          ) : (
            <Skeleton className="h-16 w-full" />
          )}

          <StatGrid className="xl:grid-cols-3">
            <StatCard label={t("Sessions · last 7 days")} loading={!d} error={q.error} onRetry={q.refetch} value={formatNumber(d?.totalSessions7d)} />
            <StatCard
              label={t("Crisis sessions · last 7 days")}
              loading={!d} error={q.error} onRetry={q.refetch}
              emphasis={d?.driftDetected ? "danger" : "default"}
              value={formatNumber(d?.crisisSessions7d)}
              hint={
                d ? (
                  <span className="inline-flex items-center gap-1">
                    {delta > 0 ? <TrendingUp className="size-3.5 text-destructive" /> : <TrendingDown className="size-3.5 text-success" />}
                    {delta === 0 ? t("Same as previous 7 days") : t("{delta} vs previous 7 days", { delta: `${delta > 0 ? "+" : ""}${formatNumber(delta)}` })}
                  </span>
                ) : undefined
              }
            />
            <StatCard label={t("Crisis sessions · previous 7 days")} loading={!d} error={q.error} onRetry={q.refetch} value={formatNumber(d?.previousPeriodCrisis)} />
          </StatGrid>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="space-y-4 p-5">
              <div>
                <h3 className="text-sm font-semibold">{t("Crisis rate vs drift threshold")}</h3>
                <p className="text-xs text-muted-foreground">{t("Crisis sessions ÷ all sessions, last 7 days")}</p>
              </div>
              {d ? (
                <ThresholdMeter label={t("Crisis rate")} value={rate} threshold={DRIFT_THRESHOLD} max={Math.max(10, Math.ceil(rate / 5) * 5)} />
              ) : (
                <Skeleton className="h-12 w-full" />
              )}
            </Card>
            <ChartCard
              title={t("Crisis sessions week over week")}
              description={t("Previous 7 days compared with the last 7 days")}
              isLoading={!d}
              height={140}
              table={
                d
                  ? {
                      columns: [t("Period"), t("Crisis sessions")],
                      rows: [
                        [t("Previous 7 days"), formatNumber(d.previousPeriodCrisis)],
                        [t("Last 7 days"), formatNumber(d.crisisSessions7d)],
                      ],
                    }
                  : undefined
              }
            >
              {d && (
                <BreakdownBarChart
                  valueLabel={t("Crisis sessions")}
                  data={[
                    { key: "prev", label: t("Previous 7 days"), value: d.previousPeriodCrisis, color: "var(--status-neutral)" },
                    { key: "last", label: t("Last 7 days"), value: d.crisisSessions7d, color: CATEGORICAL[0] },
                  ]}
                />
              )}
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}

export default function DetectionQualityPage() {
  const t = useT();
  return (
    <RequirePermission permission="analytics.view">
      <div className="space-y-8">
        <PageHeader
          title={t("Detection quality")}
          description={t("How well crisis detection is performing: whether the crisis rate is drifting, and how many alerts turn out to be false.")}
        />
        <DriftSection />
        <div className="space-y-4 border-t pt-8">
          <SectionHeader title={t("False positives")} description={t("Crisis events closed as false alerts, and which detection channels produce them.")} />
          <FalsePositivesSection />
        </div>
        <div className="space-y-4 border-t pt-8">
          <SectionHeader title={t("Alert rules")} description={t("Mood and sleep limits the platform applies today. None has been validated by a psychiatrist.")} />
          <ClinicalRulesSection />
        </div>
      </div>
    </RequirePermission>
  );
}
