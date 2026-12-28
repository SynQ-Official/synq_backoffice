"use client";

import { useT } from "@/i18n/I18nProvider";
import { msg, type T } from "@/i18n/translate";
import { DataTable, Pagination, type Column } from "@/components/admin/shared/data-table";
import { PrivacyNote } from "@/components/admin/shared/detail";
import { ListCard } from "@/components/admin/shared/list-card";
import { PageHeader } from "@/components/admin/shared/page-header";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { useListState } from "@/hooks/admin/use-list-state";
import { LANGUAGE_LABELS } from "@/lib/constants/status";
import { clinicRequestsApi } from "@/lib/api/operations";
import { formatDate } from "@/lib/formatters";
import type { ClinicAccessRequest, PageQuery } from "@/types/admin";

const COUNTRY_LABELS: Record<ClinicAccessRequest["country"], string> = { AE: msg("United Arab Emirates"), TN: msg("Tunisia") };

const columnsFor = (t: T): Column<ClinicAccessRequest>[] => [
  {
    id: "contact",
    header: t("Contact"),
    hideable: false,
    cell: (r) => (
      <div className="min-w-0">
        <p className="font-medium">{r.fullName}</p>
        <a href={`mailto:${r.email}`} className="text-xs text-muted-foreground underline-offset-4 hover:underline">
          {r.email}
        </a>
        {r.phone && <p className="text-xs text-muted-foreground" dir="ltr">{r.phone}</p>}
      </div>
    ),
  },
  {
    id: "clinic",
    header: t("Clinic"),
    cell: (r) => (
      <div>
        <p>{r.clinicName}</p>
        <p className="text-xs text-muted-foreground">{t(COUNTRY_LABELS[r.country] ?? r.country)}</p>
      </div>
    ),
  },
  {
    id: "message",
    header: t("Message"),
    hideBelow: "md",
    cell: (r) =>
      r.message ? (
        <p dir="auto" className="max-w-md whitespace-pre-wrap break-words text-[13px]">{r.message}</p>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  { id: "language", header: t("Language"), hideBelow: "lg", cell: (r) => t(LANGUAGE_LABELS[r.language]) },
  { id: "received", header: t("Received"), cell: (r) => formatDate(r.createdAt) },
];

export function ClinicRequestsView() {
  const t = useT();
  const list = useListState<PageQuery>({}, 20, { id: "clinic-requests", urlKeys: [] });
  const q = useApiQuery(["clinic-requests", list.params], () => clinicRequestsApi.list(list.params), { keepPrevious: true });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Clinic requests")}
        description={t("Clinics and clinicians who asked for access from the public website. Reply by e-mail, in the language they wrote in.")}
      />
      <ListCard title={t("Requests")} description={t("Newest first.")}>
        <DataTable
          columns={columnsFor(t)}
          rows={q.data?.data}
          rowKey={(r) => r.id}
          isLoading={q.isLoading}
          isFetching={q.isFetching}
          stale={q.isPlaceholder}
          error={q.error}
          onRetry={q.refetch}
          emptyTitle={t("No request yet")}
        />
        {q.data && (
          <Pagination
            page={q.data.page}
            totalPages={q.data.totalPages}
            total={q.data.total}
            limit={q.data.limit}
            onPageChange={list.setPage}
            isFetching={q.isFetching}
          />
        )}
      </ListCard>
      <PrivacyNote>{t("The form is public and unverified: check the sender before you create or approve an account.")}</PrivacyNote>
    </div>
  );
}
