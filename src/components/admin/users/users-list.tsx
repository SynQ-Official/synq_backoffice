"use client";

import { useAdminSession } from "@/components/admin/providers/admin-session-provider";
import { useT } from "@/i18n/I18nProvider";
import type { T } from "@/i18n/translate";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable, Pagination, type Column } from "@/components/admin/shared/data-table";
import {
  DateRangeFilter,
  FilterBar,
  optionsFrom,
  SearchInput,
  SelectFilter,
} from "@/components/admin/shared/filters";
import { ListCard } from "@/components/admin/shared/list-card";
import { Can } from "@/components/admin/shared/permission";
import { TableToolbar } from "@/components/admin/shared/table-toolbar";
import { PageHeader } from "@/components/admin/shared/page-header";
import { RiskBadge, StatusBadge } from "@/components/admin/shared/status-badge";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { useListState } from "@/hooks/admin/use-list-state";
import { useTablePrefs } from "@/hooks/admin/use-table-prefs";
import { usersApi, type UserFilters } from "@/lib/api/users";
import { DISEASE_LABELS, LANGUAGE_LABELS, RISK_META, USER_STATUS_META } from "@/lib/constants/status";
import { formatDate, formatNumber, formatRelative, patientRef } from "@/lib/formatters";
import {
  DISEASE_TYPES,
  LANGUAGES,
  RISK_LEVELS,
  USER_STATUSES,
  type AdminUser,
  type DiseaseType,
  type Language,
  type RiskLevel,
  type UserStatus,
} from "@/types/admin";

type Filters = Omit<UserFilters, "page" | "limit">;

const INITIAL: Filters = { sort_by: "created_at", order: "desc" };

const URL_KEYS = [
  "search",
  "status",
  "risk_level",
  "detected_disease",
  "lang",
  "last_active_days",
  "min_crises",
  "from",
  "to",
  "sort_by",
  "order",
] as const satisfies readonly (keyof Filters)[];

function initials(nickname: string): string {
  return nickname.trim().slice(0, 2).toUpperCase() || "?";
}

const columnsFor = (t: T): Column<AdminUser>[] => [
  {
    id: "patient",
    header: t("Patient"),
    hideable: false,
    cell: (u) => (
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-semibold text-sidebar-active-foreground ring-1 ring-inset ring-primary/10">
          {initials(u.nickname)}
        </span>
        <div className="min-w-0">
          <p className="font-medium tabular-nums group-hover/row:text-primary">{patientRef(u.patientNumber)}</p>
          <p className="truncate text-xs text-muted-foreground">{u.nickname}</p>
        </div>
      </div>
    ),
  },
  { id: "status", header: t("Status"), cell: (u) => <StatusBadge value={u.status} meta={USER_STATUS_META} /> },
  { id: "risk", header: t("Risk"), cell: (u) => <RiskBadge level={u.riskLevel} />, hideBelow: "sm" },
  {
    id: "orientation",
    header: t("Orientation"),
    hideBelow: "lg",
    cell: (u) => <span className="text-muted-foreground">{u.detectedDisease ? t(DISEASE_LABELS[u.detectedDisease]) : "—"}</span>,
  },
  { id: "lang", header: t("Language"), hideBelow: "xl", cell: (u) => t(LANGUAGE_LABELS[u.language] ?? u.language) },
  {
    id: "crises",
    header: t("Crises"),
    hideBelow: "xl",
    align: "right",
    cell: (u) => <span className={u.crisisCount > 0 ? "font-medium text-serious" : "text-muted-foreground"}>{formatNumber(u.crisisCount)}</span>,
  },
  { id: "created", header: t("Joined"), sortKey: "created_at", hideBelow: "md", cell: (u) => formatDate(u.createdAt) },
  {
    id: "active",
    header: t("Last active"),
    sortKey: "last_active_at",
    hideBelow: "lg",
    cell: (u) => <span className="text-muted-foreground">{u.lastActiveAt ? formatRelative(u.lastActiveAt) : t("Never")}</span>,
  },
];

export function UsersList() {
  const t = useT();
  const router = useRouter();
  // SUPPORT never receives health data (the API refuses it): no column or filter for it.
  const health = useAdminSession().admin.role !== "SUPPORT";
  const columns = columnsFor(t).filter((c) => health || !["risk", "orientation", "crises"].includes(c.id));
  const list = useListState<Filters>(INITIAL, 20, { id: "users", urlKeys: URL_KEYS });
  const { filters, update } = list;
  const prefs = useTablePrefs("users");
  const q = useApiQuery(["users", list.params], () => usersApi.list(list.params), { keepPrevious: true });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Users")}
        description={t("Patient accounts, shown by their VM reference. Open a patient for account operations and metadata history.")}
        actions={
          <Can permission="exports.users">
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin/exports">
                <Download /> {t("Export CSV")}
              </Link>
            </Button>
          </Can>
        }
      />
      <ListCard>
        <TableToolbar
          total={q.data?.total}
          noun={t("patients")}
          isFetching={q.isFetching}
          activeFilterCount={list.activeFilterCount}
          columns={columns}
          prefs={prefs}
          className="border-b"
        />
        <FilterBar onReset={list.reset} canReset={list.isFiltered}>
          <SearchInput value={filters.search ?? ""} onChange={(v) => update({ search: v || undefined })} placeholder={t("Search nickname or email")} />
          <SelectFilter label={t("Status")} value={filters.status} options={optionsFrom(USER_STATUSES, USER_STATUS_META)} onChange={(v) => update({ status: v as UserStatus })} />
          {health && <SelectFilter label={t("Risk")} value={filters.risk_level} options={optionsFrom(RISK_LEVELS, RISK_META)} onChange={(v) => update({ risk_level: v as RiskLevel })} />}
          {health && <SelectFilter label={t("Orientation")} value={filters.detected_disease} options={optionsFrom(DISEASE_TYPES, DISEASE_LABELS)} onChange={(v) => update({ detected_disease: v as DiseaseType })} />}
          <SelectFilter label={t("Language")} value={filters.lang} options={optionsFrom(LANGUAGES, LANGUAGE_LABELS)} onChange={(v) => update({ lang: v as Language })} />
          <SelectFilter
            label={t("Active")}
            allLabel={t("Any time")}
            value={filters.last_active_days?.toString()}
            options={[
              { value: "1", label: t("Last 24 hours") },
              { value: "7", label: t("Last 7 days") },
              { value: "30", label: t("Last 30 days") },
            ]}
            onChange={(v) => update({ last_active_days: v ? Number(v) : undefined })}
          />
          {health && (
          <SelectFilter
            label={t("Crises")}
            allLabel={t("Any")}
            value={filters.min_crises?.toString()}
            options={[
              { value: "1", label: t("At least 1") },
              { value: "3", label: t("At least 3") },
            ]}
            onChange={(v) => update({ min_crises: v ? Number(v) : undefined })}
          />
          )}
          <DateRangeFilter value={{ from: filters.from, to: filters.to }} onChange={(r) => update({ from: r.from, to: r.to })} allLabel={t("Any sign-up date")} />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={q.data?.data}
          rowKey={(u) => u.id}
          isLoading={q.isLoading}
          isFetching={q.isFetching}
          stale={q.isPlaceholder}
          density={prefs.density}
          hiddenColumns={prefs.hidden}
          error={q.error}
          onRetry={q.refetch}
          onRowClick={(u) => router.push(`/admin/users/${u.id}`)}
          sort={{ sortBy: filters.sort_by, order: filters.order }}
          onSortChange={(s) => update({ sort_by: s.sortBy as Filters["sort_by"], order: s.order })}
          emptyTitle={list.isFiltered ? t("No users match these filters") : t("No users yet")}
          emptyDescription={list.isFiltered ? t("Try removing a filter or widening the date range.") : undefined}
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
    </div>
  );
}
