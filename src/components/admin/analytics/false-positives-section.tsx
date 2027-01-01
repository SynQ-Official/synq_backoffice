"use client";

import { msg } from "@/i18n/translate";
import { CircleSlash, Siren, Target } from "lucide-react";
import { Card } from "@/components/ui/card";
import { BreakdownBarChart } from "@/components/admin/charts/breakdown-bar-chart";
import { ChartCard } from "@/components/admin/charts/chart-card";
import { DistributionBar } from "@/components/admin/charts/distribution-bar";
import { countsToBreakdown, groupByToCounts, sumCounts } from "@/components/admin/charts/transform";
import { StatCard, StatGrid } from "@/components/admin/shared/stat-card";
import { ErrorState } from "@/components/admin/shared/states";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { analyticsApi } from "@/lib/api/analytics";
import { formatNumber, formatPercent, parsePercent } from "@/lib/formatters";
import { TRIGGER_TYPES } from "@/types/admin";
import { useT } from "@/i18n/I18nProvider";

const TRIGGER_LABELS = { NLP: msg("NLP"), JOURNAL: msg("Journal"), SPARK: msg("Spark"), DIAGNOSTIC: msg("Diagnostic"), BIOMETRICS: msg("Biometrics"), MANUAL: msg("Manual") };

/** Crisis events closed as false alerts, and which detection channels produce them. */
export function FalsePositivesSection() {
  const t = useT();
  const q = useApiQuery(["analytics", "false-positives"], analyticsApi.falsePositives);
  const d = q.data;
  const counts = groupByToCounts(d?.byTriggerType, "triggerType");
  const rows = countsToBreakdown(counts, { order: TRIGGER_TYPES, labels: TRIGGER_LABELS });
  const translated = rows.map((r) => ({ ...r, label: t(r.label) }));
  const rate = parsePercent(d?.falsePositiveRate);

  if (q.error) {
    return (
      <Card>
        <ErrorState error={q.error} onRetry={q.refetch} />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <StatGrid className="xl:grid-cols-3">
        <StatCard label={t("False-positive rate")} icon={Target} loading={!d} error={q.error} onRetry={q.refetch} emphasis={rate !== null && rate > 20 ? "warning" : "default"} value={formatPercent(rate)} hint={t("False alerts ÷ all crisis events")} />
        <StatCard label={t("False alerts")} icon={CircleSlash} loading={!d} error={q.error} onRetry={q.refetch} value={formatNumber(d?.falseAlerts)} />
        <StatCard label={t("Crisis events")} icon={Siren} href="/admin/crisis-events" loading={!d} error={q.error} onRetry={q.refetch} value={formatNumber(d?.totalCrisis)} hint={t("All time")} />
      </StatGrid>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <ChartCard
          className="lg:col-span-3"
          title={t("False alerts by trigger")}
          description={t("Which detection channel raised the events closed as false alerts")}
          isLoading={!d}
          isEmpty={sumCounts(counts) === 0}
          emptyLabel={t("No false alerts recorded")}
          table={{ columns: [t("Trigger"), t("False alerts")], rows: translated.map((r) => [r.label, formatNumber(r.value)]) }}
        >
          <BreakdownBarChart data={translated} valueLabel={t("False alerts")} total={sumCounts(counts)} />
        </ChartCard>
        <ChartCard className="lg:col-span-2" title={t("Crisis outcomes")} description={t("False alerts among all crisis events")} isLoading={!d} isEmpty={!d?.totalCrisis} height={140}>
          {d && (
            <DistributionBar
              ariaLabel={t("False alerts among crisis events")}
              segments={[
                { key: "other", label: t("Other outcomes"), value: d.totalCrisis - d.falseAlerts, color: "var(--chart-1)" },
                { key: "false", label: t("False alerts"), value: d.falseAlerts, color: "var(--status-neutral)" },
              ]}
            />
          )}
        </ChartCard>
      </div>
    </div>
  );
}
