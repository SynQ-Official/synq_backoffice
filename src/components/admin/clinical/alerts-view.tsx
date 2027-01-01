"use client";

import { useEffect, useState } from "react";
import { BellRing, Route, ShieldAlert, ShieldCheck } from "lucide-react";
import { DataTable, Pagination } from "@/components/admin/shared/data-table";
import { BooleanFilter, DateRangeFilter, FilterBar, optionsFrom, SelectFilter } from "@/components/admin/shared/filters";
import { ListCard } from "@/components/admin/shared/list-card";
import { PageHeader } from "@/components/admin/shared/page-header";
import { StatCard, StatGrid } from "@/components/admin/shared/stat-card";
import { QueueTabs, TableToolbar } from "@/components/admin/shared/table-toolbar";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { useListState } from "@/hooks/admin/use-list-state";
import { useAlertCounts } from "@/hooks/admin/use-queue-counts";
import { useTablePrefs } from "@/hooks/admin/use-table-prefs";
import { alertsApi, type AlertFilters } from "@/lib/api/clinical";
import { ALERT_TYPE_META, RISK_META } from "@/lib/constants/status";
import { formatNumber } from "@/lib/formatters";
import { ALERT_TYPES, RISK_LEVELS, type AlertStatus, type AlertType, type ClinicalAlert, type RiskLevel } from "@/types/admin";
import { AlertDrawer, alertColumns } from "./alerts-parts";
import { AlertsInsights } from "./alerts-insights";
import { useT } from "@/i18n/I18nProvider";

type Filters = Omit<AlertFilters, "page" | "limit">;

const INITIAL: Filters = { status: "OPEN" };
const URL_KEYS = ["status", "severity", "type", "unrouted", "sla_breached", "open", "from", "to"] as const satisfies readonly (keyof Filters)[];

export function ClinicalAlertsView({ focus }: { focus?: string }) {
  const t = useT();
  const list = useListState<Filters>(INITIAL, 20, { id: "clinical-alerts", urlKeys: URL_KEYS });
  const { filters, update } = list;
  const columns = alertColumns(t);
  const prefs = useTablePrefs("clinical-alerts");
  const [selected, setSelected] = useState<ClinicalAlert | null>(null);
  // Deep link (e.g. from a notification): open the alert's drawer whatever the queue filter shows.
  const focused = useApiQuery(["clinical-alerts", "focus", focus], () => alertsApi.list({ id: focus, limit: 1 }), { enabled: !!focus });
  const focusedAlert = focused.data?.data[0];
  // Adjusted during render (not in an effect): a new deep-linked alert opens its drawer once.
  const [openedFocus, setOpenedFocus] = useState<ClinicalAlert | undefined>(undefined);
  if (focusedAlert && focusedAlert !== openedFocus) {
    setOpenedFocus(focusedAlert);
    setSelected(focusedAlert);
  }
  const totals = useAlertCounts({ live: true });

  const q = useApiQuery(["clinical-alerts", "list", list.params], () => alertsApi.list(list.params), { keepPrevious: true });

  const open = totals.open.data?.total;
  const acknowledged = totals.acknowledged.data?.total;
  const escalated = totals.escalated.data?.total;
  const unrouted = totals.unrouted.data?.total ?? 0;
  const breached = totals.breached.data?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Clinical alerts")}
        description={t("Alerts raised by the rules engine for the care team. Rerouting an alert hands the SLA to the new assignee and is recorded in the audit log.")}
      />

      <StatGrid>
        <StatCard
          label={t("Open")}
          icon={BellRing}
          emphasis={(open ?? 0) > 0 ? "warning" : "success"}
          loading={totals.open.isLoading}
          error={totals.open.error}
          onRetry={totals.open.refetch}
          value={formatNumber(open)}
          hint={t("Not acknowledged yet")}
          onClick={() => update({ status: "OPEN", unrouted: undefined, sla_breached: undefined, open: undefined })}
          active={filters.status === "OPEN" && filters.unrouted === undefined && filters.sla_breached === undefined}
        />
        <StatCard
          label={t("Acknowledged")}
          icon={ShieldCheck}
          loading={totals.acknowledged.isLoading}
          error={totals.acknowledged.error}
          onRetry={totals.acknowledged.refetch}
          value={formatNumber(acknowledged)}
          hint={t("Being handled by a clinician")}
          onClick={() => update({ status: "ACKNOWLEDGED", unrouted: undefined, sla_breached: undefined, open: undefined })}
          active={filters.status === "ACKNOWLEDGED" && filters.unrouted === undefined && filters.sla_breached === undefined}
        />
        <StatCard
          label={t("Unrouted")}
          icon={Route}
          emphasis={unrouted > 0 ? "danger" : "success"}
          live={unrouted > 0}
          loading={totals.unrouted.isLoading}
          error={totals.unrouted.error}
          onRetry={totals.unrouted.refetch}
          value={formatNumber(totals.unrouted.data?.total)}
          hint={t("No clinician assigned · still open")}
          onClick={() => update({ status: undefined, unrouted: true, sla_breached: undefined, open: true })}
          active={filters.unrouted === true && filters.open === true && filters.status === undefined}
        />
        <StatCard
          label={t("SLA breached")}
          icon={ShieldAlert}
          emphasis={breached > 0 ? "danger" : "success"}
          loading={totals.breached.isLoading}
          error={totals.breached.error}
          onRetry={totals.breached.refetch}
          value={formatNumber(totals.breached.data?.total)}
          hint={t("Past the response deadline · still open")}
          onClick={() => update({ status: undefined, sla_breached: true, unrouted: undefined, open: true })}
          active={filters.sla_breached === true && filters.open === true && filters.status === undefined}
        />
      </StatGrid>

      <AlertsInsights />

      <ListCard title={t("Alert queue")} description={t("Newest alerts first · counts refresh every minute")}>
        <QueueTabs<AlertStatus>
          label={t("Alert status")}
          value={filters.status}
          onChange={(status) => update({ status, open: undefined })}
          tabs={[
            { value: "OPEN", label: t("Open"), count: open, tone: "warning" },
            { value: "ACKNOWLEDGED", label: t("Acknowledged"), count: acknowledged, tone: "info" },
            { value: "ESCALATED", label: t("Escalated"), count: escalated, tone: "danger" },
            { value: "RESOLVED", label: t("Resolved") },
            { value: "DISMISSED", label: t("Dismissed") },
            { value: undefined, label: t("All") },
          ]}
        />
        <FilterBar onReset={list.reset} canReset={list.isFiltered}>
          <SelectFilter
            label={t("Severity")}
            value={filters.severity}
            options={optionsFrom(RISK_LEVELS, RISK_META)}
            onChange={(v) => update({ severity: v as RiskLevel })}
          />
          <SelectFilter
            label={t("Type")}
            value={filters.type}
            options={optionsFrom(ALERT_TYPES, ALERT_TYPE_META)}
            onChange={(v) => update({ type: v as AlertType })}
          />
          <BooleanFilter
            label={t("Routed")}
            value={filters.unrouted}
            onChange={(v) => update({ unrouted: v, open: undefined })}
            trueLabel={t("Unrouted")}
            falseLabel={t("Routed")}
          />
          <BooleanFilter
            label="SLA"
            value={filters.sla_breached}
            onChange={(v) => update({ sla_breached: v, open: undefined })}
            trueLabel={t("Breached")}
            falseLabel={t("Within SLA")}
          />
          <DateRangeFilter
            value={{ from: filters.from, to: filters.to }}
            onChange={(r) => update({ from: r.from, to: r.to })}
            allLabel={t("Any trigger date")}
          />
        </FilterBar>
        <TableToolbar
          total={q.data?.total}
          noun={t("alerts")}
          isFetching={q.isFetching}
          activeFilterCount={list.activeFilterCount}
          columns={columns}
          prefs={prefs}
          className="border-b"
        />
        <DataTable
          columns={columns}
          rows={q.data?.data}
          rowKey={(a) => a.id}
          isLoading={q.isLoading}
          isFetching={q.isFetching}
          stale={q.isPlaceholder}
          density={prefs.density}
          hiddenColumns={prefs.hidden}
          error={q.error}
          onRetry={q.refetch}
          onRowClick={(a) => setSelected(a)}
          activeRowKey={selected?.id}
          emptyTitle={list.isFiltered ? t("No alerts match these filters") : t("No open alerts — the queue is clear")}
          rowClassName={(a) =>
            a.slaBreached && a.status !== "RESOLVED" && a.status !== "DISMISSED"
              ? "bg-destructive-soft/40 shadow-[inset_2px_0_0_var(--destructive)]"
              : undefined
          }
        />
        {q.data && (
          <Pagination
            page={q.data.page}
            totalPages={q.data.totalPages}
            total={q.data.total}
            limit={q.data.limit}
            onPageChange={list.setPage}
            onLimitChange={list.setLimit}
            isFetching={q.isFetching}
          />
        )}
      </ListCard>

      <AlertDrawer alert={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
