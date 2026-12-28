"use client";

import { useState } from "react";
import { AlertOctagon, Clock, Siren, TrendingUp } from "lucide-react";
import { DataTable, Pagination } from "@/components/admin/shared/data-table";
import {
  BooleanFilter,
  DateRangeFilter,
  FilterBar,
  optionsFrom,
  SelectFilter,
} from "@/components/admin/shared/filters";
import { ListCard } from "@/components/admin/shared/list-card";
import { PageHeader } from "@/components/admin/shared/page-header";
import { StatCard, StatGrid } from "@/components/admin/shared/stat-card";
import { QueueTabs, TableToolbar } from "@/components/admin/shared/table-toolbar";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { useListState } from "@/hooks/admin/use-list-state";
import { useCrisisCounts } from "@/hooks/admin/use-queue-counts";
import { openCrisisTotal, readCounter } from "@/lib/counters";
import { useTablePrefs } from "@/hooks/admin/use-table-prefs";
import { crisisApi, type CrisisFilters } from "@/lib/api/clinical";
import { RISK_META, TRIGGER_META } from "@/lib/constants/status";
import { formatNumber } from "@/lib/formatters";
import { RISK_LEVELS, TRIGGER_TYPES, type CrisisStatus, type RiskLevel, type TriggerType } from "@/types/admin";
import { CrisisDrawer, crisisColumns } from "./crisis-parts";
import { countriesWithoutNumber } from "@/lib/crisis-numbers";
import { useT } from "@/i18n/I18nProvider";

type Filters = Omit<CrisisFilters, "page" | "limit">;

const INITIAL: Filters = { status: "PENDING" };
const URL_KEYS = ["status", "severity", "trigger_type", "sla_breached", "open", "from", "to"] as const satisfies readonly (keyof Filters)[];

export function CrisisEventsView({ focus }: { focus?: string }) {
  const t = useT();
  const list = useListState<Filters>(INITIAL, 20, { id: "crisis-events", urlKeys: URL_KEYS });
  const { filters, update } = list;
  const columns = crisisColumns(t);
  const prefs = useTablePrefs("crisis-events");
  const [selected, setSelected] = useState<string | null>(focus ?? null);
  const totals = useCrisisCounts({ live: true });

  const q = useApiQuery(["crisis-events", "list", list.params], () => crisisApi.list(list.params), { keepPrevious: true });

  const pending = totals.pending.data?.total;
  const inProgress = totals.inProgress.data?.total;
  const escalated = totals.escalated.data?.total;
  const breached = totals.breached.data?.total ?? 0;
  const critical = totals.criticalPending.data?.total ?? 0;
  // "Nothing open" only when all three statuses loaded; a failed one leaves the hint out.
  const openTotal = openCrisisTotal(readCounter(totals.pending), readCounter(totals.inProgress), readCounter(totals.escalated));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Crisis events")}
        description={t("Every crisis raised by a detection channel, with its handling status and SLA. Escalating routes a clinical alert to the on-call psychologist.")}
      />
      <MissingEmergencyNumbers />

      <StatGrid>
        <StatCard
          label={t("Pending")}
          icon={Siren}
          emphasis={(pending ?? 0) > 0 ? "danger" : "success"}
          live={critical > 0}
          loading={totals.pending.isLoading}
          error={totals.pending.error}
          onRetry={totals.pending.refetch}
          value={formatNumber(pending)}
          hint={critical > 0 ? t("{count} critical waiting for a handler", { count: formatNumber(critical) }) : t("Waiting for a handler")}
          onClick={() => update({ status: "PENDING", sla_breached: undefined, open: undefined })}
          active={filters.status === "PENDING" && filters.sla_breached === undefined}
        />
        <StatCard
          label={t("In progress")}
          icon={Clock}
          emphasis="warning"
          loading={totals.inProgress.isLoading}
          error={totals.inProgress.error}
          onRetry={totals.inProgress.refetch}
          value={formatNumber(inProgress)}
          hint={t("Taken, not yet closed")}
          onClick={() => update({ status: "IN_PROGRESS", sla_breached: undefined, open: undefined })}
          active={filters.status === "IN_PROGRESS" && filters.sla_breached === undefined}
        />
        <StatCard
          label={t("SLA breached")}
          icon={AlertOctagon}
          emphasis={breached > 0 ? "danger" : "success"}
          loading={totals.breached.isLoading}
          error={totals.breached.error}
          onRetry={totals.breached.refetch}
          value={formatNumber(totals.breached.data?.total)}
          hint={t("Past the response deadline · still open")}
          onClick={() => update({ status: undefined, sla_breached: true, open: true })}
          active={filters.sla_breached === true && filters.open === true && filters.status === undefined}
        />
        <StatCard
          label={t("Escalated")}
          icon={TrendingUp}
          loading={totals.escalated.isLoading}
          error={totals.escalated.error}
          onRetry={totals.escalated.refetch}
          value={formatNumber(escalated)}
          hint={openTotal === null ? undefined : openTotal > 0 ? t("{count} events still open", { count: formatNumber(openTotal) }) : t("Nothing open")}
          onClick={() => update({ status: "ESCALATED", sla_breached: undefined, open: undefined })}
          active={filters.status === "ESCALATED" && filters.sla_breached === undefined}
        />
      </StatGrid>

      <ListCard title={t("Crisis queue")} description={t("Newest detections first · counts refresh every minute")}>
        <QueueTabs<CrisisStatus>
          label={t("Crisis status")}
          value={filters.status}
          onChange={(status) => update({ status, open: undefined })}
          tabs={[
            { value: "PENDING", label: t("Pending"), count: pending, tone: "danger" },
            { value: "IN_PROGRESS", label: t("In progress"), count: inProgress, tone: "info" },
            { value: "ESCALATED", label: t("Escalated"), count: escalated, tone: "warning" },
            { value: "RESOLVED", label: t("Resolved") },
            { value: "FALSE_ALERT", label: t("False alerts") },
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
            label={t("Trigger")}
            value={filters.trigger_type}
            options={optionsFrom(TRIGGER_TYPES, TRIGGER_META)}
            onChange={(v) => update({ trigger_type: v as TriggerType })}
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
            allLabel={t("Any detection date")}
          />
        </FilterBar>
        <TableToolbar
          total={q.data?.total}
          noun={t("events")}
          isFetching={q.isFetching}
          activeFilterCount={list.activeFilterCount}
          columns={columns}
          prefs={prefs}
          className="border-b"
        />
        <DataTable
          columns={columns}
          rows={q.data?.data}
          rowKey={(c) => c.id}
          isLoading={q.isLoading}
          isFetching={q.isFetching}
          stale={q.isPlaceholder}
          density={prefs.density}
          hiddenColumns={prefs.hidden}
          error={q.error}
          onRetry={q.refetch}
          onRowClick={(c) => setSelected(c.id)}
          activeRowKey={selected}
          emptyTitle={list.isFiltered ? t("No crisis events match these filters") : t("No pending crisis — the queue is clear")}
          rowClassName={(c) =>
            c.slaBreached && c.status !== "RESOLVED" && c.status !== "FALSE_ALERT"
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

      <CrisisDrawer crisisId={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

/** Countries whose patients have no emergency number: a crisis there cannot show one. Shown only when there are some. */
function MissingEmergencyNumbers() {
  const t = useT();
  const numbers = useApiQuery(["crisis", "emergency-numbers"], () => crisisApi.emergencyNumbers());
  const missing = numbers.data ? countriesWithoutNumber(numbers.data.data) : [];
  if (missing.length === 0) return null;
  return (
    <div role="alert" className="flex gap-3 rounded-lg border border-warning-border bg-warning-soft p-3 text-[13px]">
      <Siren className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>
        <p className="font-medium">{t.n(missing.length, "No emergency number for {count} country", "No emergency number for {count} countries")}</p>
        <p className="mt-1 text-muted-foreground">
          {missing.map((row) => `${row.country} (${t.n(row.patients, "{count} patient", "{count} patients", { count: formatNumber(row.patients) })})`).join(" · ")}
        </p>
      </div>
    </div>
  );
}
