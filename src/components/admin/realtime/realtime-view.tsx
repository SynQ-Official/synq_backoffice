"use client";

import type { T } from "@/i18n/translate";
import { msg } from "@/i18n/translate";
import { HeartHandshake, Radio, ShieldCheck, Stethoscope, Users, type LucideIcon } from "lucide-react";
import { ListCard } from "@/components/admin/shared/list-card";
import { PageHeader } from "@/components/admin/shared/page-header";
import { DataTable, type Column } from "@/components/admin/shared/data-table";
import { DataState, EmptyState } from "@/components/admin/shared/states";
import { StatCard, StatGrid } from "@/components/admin/shared/stat-card";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { realtimeApi } from "@/lib/api/realtime";
import { formatNumber, formatRelative } from "@/lib/formatters";
import type { RealtimeKind, RealtimeStats } from "@/types/admin";
import { useT } from "@/i18n/I18nProvider";

const KINDS: RealtimeKind[] = ["patient", "parent", "psychologist", "admin"];
const KIND_LABEL: Record<RealtimeKind, string> = { patient: msg("Patients"), parent: msg("Parents"), psychologist: msg("Clinicians"), admin: msg("Admins") };
const KIND_ICON: Record<RealtimeKind, LucideIcon> = { patient: Users, parent: HeartHandshake, psychologist: Stethoscope, admin: ShieldCheck };
const REFRESH_MS = 15_000;

interface LoginRow {
  key: string;
  label: string;
  last24h: number;
  last7d: number;
  last30d: number;
  total?: boolean;
}

function loginRows(stats: RealtimeStats): LoginRow[] {
  const sum = (window: keyof RealtimeStats["logins"]) => KINDS.reduce((n, kind) => n + stats.logins[window][kind], 0);
  const rows: LoginRow[] = KINDS.map((kind) => ({
    key: kind,
    label: KIND_LABEL[kind],
    last24h: stats.logins.last24h[kind],
    last7d: stats.logins.last7d[kind],
    last30d: stats.logins.last30d[kind],
  }));
  return [...rows, { key: "total", label: msg("Total"), last24h: sum("last24h"), last7d: sum("last7d"), last30d: sum("last30d"), total: true }];
}

const loginColumns = (t: T): Column<LoginRow>[] => [
  { id: "kind", header: t("Kind"), cell: (r) => <span className={r.total ? "font-medium" : undefined}>{t(r.label)}</span> },
  { id: "24h", header: t("Last 24 h"), align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.last24h)}</span> },
  { id: "7d", header: t("Last 7 days"), align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.last7d)}</span> },
  { id: "30d", header: t("Last 30 days"), align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.last30d)}</span> },
];

export function RealtimeView() {
  const t = useT();
  const q = useApiQuery(["realtime", "stats"], () => realtimeApi.stats(), { refetchInterval: REFRESH_MS });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Connected users & logins")}
        description={t("Who is connected to the live channel right now, and how many distinct accounts signed in over the last day, week and month.")}
        meta={q.data && <span className="text-xs text-muted-foreground">{t("Refreshes every 15 s · updated {time}", { time: formatRelative(q.data.generatedAt) })}</span>}
      />

      <DataState data={q.data} error={q.error} isLoading={q.isLoading} onRetry={q.refetch}>
        {(stats) => {
          const logins = loginRows(stats);
          return (
          <>
            {q.error && <p role="alert" className="text-xs text-destructive">{t("The last refresh failed: {message}", { message: t(q.error.message) })}</p>}

            <StatGrid className="xl:grid-cols-5">
              {KINDS.map((kind) => (
                <StatCard
                  key={kind}
                  label={t(KIND_LABEL[kind])}
                  icon={KIND_ICON[kind]}
                  error={q.error} onRetry={q.refetch} value={formatNumber(stats.connected[kind])}
                  hint={t("Connected now")}
                  live={stats.connected[kind] > 0}
                />
              ))}
              <StatCard
                label={t("Total connected")}
                icon={Radio}
                error={q.error} onRetry={q.refetch} value={formatNumber(stats.connected.total)}
                hint={stats.connected.total === 0 ? t("No one is connected right now") : t("Distinct accounts, live channel")}
                emphasis={stats.connected.total > 0 ? "success" : "default"}
                live={stats.connected.total > 0}
              />
            </StatGrid>

            <ListCard
              title={t("Distinct logins")}
              description={t("Accounts that signed in during each window. Counts start from when this feature was deployed, so earlier logins are not included.")}
            >
              {logins.every((r) => r.last24h + r.last7d + r.last30d === 0) ? (
                <EmptyState compact title={t("No logins recorded yet")} description={t("Logins appear here as people sign in after this feature was deployed.")} />
              ) : (
                <DataTable columns={loginColumns(t)} rows={logins} rowKey={(r) => r.key} density="compact" />
              )}
            </ListCard>
          </>
          );
        }}
      </DataState>
    </div>
  );
}
