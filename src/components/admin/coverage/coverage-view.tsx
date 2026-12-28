"use client";

import { useT } from "@/i18n/I18nProvider";
import { msg } from "@/i18n/translate";
import { useState } from "react";
import { CalendarClock, CalendarPlus, ShieldAlert, ShieldCheck, Trash2, UserRoundX, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/admin/shared/confirm-dialog";
import { DataTable, Pagination, type Column } from "@/components/admin/shared/data-table";
import { FilterBar, SelectFilter } from "@/components/admin/shared/filters";
import { Field, FormDialog } from "@/components/admin/shared/form-dialog";
import { PageHeader } from "@/components/admin/shared/page-header";
import { Can } from "@/components/admin/shared/permission";
import { StatCard, StatGrid } from "@/components/admin/shared/stat-card";
import { StatusBadge } from "@/components/admin/shared/status-badge";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { useListState } from "@/hooks/admin/use-list-state";
import { coverageApi, type CoverageFilters } from "@/lib/api/coverage";
import { showCoverNow } from "@/lib/coverage";
import { errorFor, fieldMessage } from "@/lib/field-errors";
import { psychologistsApi } from "@/lib/api/assignments";
import { isClinicalRole } from "@/lib/clinical-roles";
import { CLINICIAN_ROLE_LABELS, PSYCHOLOGIST_STATUS_META } from "@/lib/constants/status";
import { formatDate, formatDateTime, formatNumber } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { CoverageOverviewRow, CoverageShift, CoverageType, CoverageWindow } from "@/types/admin";

const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`.trim();
const TYPE_LABEL: Record<CoverageType, string> = { LEAVE_COVER: msg("Absence cover"), ON_CALL: msg("Clinic on-call") };
const WINDOWS: Array<{ value: CoverageWindow; label: string }> = [
  { value: "CURRENT", label: msg("In effect now") },
  { value: "UPCOMING", label: msg("Upcoming") },
  { value: "PAST", label: msg("Past") },
  { value: "ALL", label: msg("All") },
];

/** `datetime-local` value (no zone) → ISO in the admin's local zone. */
const toIso = (local: string) => (local ? new Date(local).toISOString() : "");
const localNow = (offsetHours = 0) => {
  const d = new Date(Date.now() + offsetHours * 3_600_000);
  d.setMinutes(0, 0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function BookDialog({ absentId, onClose }: { absentId?: string; onClose: () => void }) {
  const t = useT();
  const clinicians = useApiQuery(["psychologists", "picker"], () => psychologistsApi.directory({ limit: 100 }));
  const [kind, setKind] = useState<CoverageType>(absentId ? "LEAVE_COVER" : "LEAVE_COVER");
  const [absent, setAbsent] = useState(absentId ?? "");
  const [covering, setCovering] = useState("");
  const [from, setFrom] = useState(localNow(1));
  const [to, setTo] = useState(localNow(24 * 7));

  const m = useApiMutation(
    () => coverageApi.create({ coveringId: covering, absentId: kind === "LEAVE_COVER" ? absent : undefined, type: kind, startsAt: toIso(from), endsAt: toIso(to) }),
    { invalidate: ["coverage", "psychologists", "system"], successMessage: t("Cover booked"), onSuccess: onClose },
  );

  const list = clinicians.data?.data ?? [];
  const coveringRefusal = errorFor(m.error?.fieldErrors ?? [], "coveringId");
  const valid = !!covering && (kind === "ON_CALL" || (!!absent && absent !== covering)) && !!from && !!to && new Date(to) > new Date(from);

  return (
    <FormDialog error={m.error} open onOpenChange={(o) => !o && onClose()} title={t("Book cover")} description={t("Alerts for the covered clinician's patients are routed to the covering clinician during the shift, and they can open those patients (consent still applies).")} submitLabel={t("Book")} isPending={m.isPending} canSubmit={valid} onSubmit={() => void m.mutate(undefined)}>
      <Field label={t("Type")} htmlFor="cv-type">
        <Select value={kind} onValueChange={(v) => { m.reset(); setKind(v as CoverageType); }}>
          <SelectTrigger id="cv-type"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="LEAVE_COVER">{t("Absence cover: replaces one clinician")}</SelectItem>
            <SelectItem value="ON_CALL">{t("Clinic on-call: answers for the whole clinic")}</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      {kind === "LEAVE_COVER" && (
        <Field label={t("Clinician who is away")} htmlFor="cv-absent">
          <Select value={absent} onValueChange={(v) => { m.reset(); setAbsent(v); }}>
            <SelectTrigger id="cv-absent"><SelectValue placeholder={t("Select a clinician")} /></SelectTrigger>
            <SelectContent>{list.map((c) => <SelectItem key={c.id} value={c.id}>{fullName(c)} · {t("{count} active", { count: c.activeCaseload })}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
      )}
      <Field label={t("Covering clinician")} htmlFor="cv-covering" hint={t("Only active clinicians with a valid licence who are not away can cover.")} error={coveringRefusal ? fieldMessage(coveringRefusal.code, t) : null}>
        <Select value={covering} onValueChange={(v) => { m.reset(); setCovering(v); }}>
          <SelectTrigger id="cv-covering"><SelectValue placeholder={t("Select a clinician")} /></SelectTrigger>
          <SelectContent>
            {list.filter((c) => c.status === "ACTIVE" && c.id !== absent && isClinicalRole(c.clinicalRole)).map((c) => (
              <SelectItem key={c.id} value={c.id}>{fullName(c)} · {t(CLINICIAN_ROLE_LABELS[c.clinicalRole])}{c.clinic ? ` · ${c.clinic.name}` : ""}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("From")} htmlFor="cv-from"><Input id="cv-from" type="datetime-local" value={from} onChange={(e) => { m.reset(); setFrom(e.target.value); }} /></Field>
        <Field label={t("Until")} htmlFor="cv-to" error={from && to && new Date(to) <= new Date(from) ? t("Must be after the start") : null}><Input id="cv-to" type="datetime-local" value={to} onChange={(e) => { m.reset(); setTo(e.target.value); }} /></Field>
      </div>
    </FormDialog>
  );
}

function OverviewTab({ onBook }: { onBook: (absentId: string) => void }) {
  const t = useT();
  const q = useApiQuery(["coverage", "overview"], () => coverageApi.overview(), { refetchInterval: 60_000 });
  const rows = q.data?.data ?? [];

  const columns: Column<CoverageOverviewRow>[] = [
    {
      id: "name", header: t("Clinician"), hideable: false,
      cell: (r) => (
        <div>
          <p className="font-medium">{fullName(r)}</p>
          <p className="text-xs text-muted-foreground">{t(CLINICIAN_ROLE_LABELS[r.clinicalRole])}{r.clinic ? ` · ${r.clinic.name}` : ""}</p>
        </div>
      ),
    },
    {
      id: "status", header: t("Status"),
      cell: (r) => (
        <div className="flex flex-col items-start gap-1.5">
          <StatusBadge value={r.status} meta={PSYCHOLOGIST_STATUS_META} />
          {r.unavailableReason === "LICENCE_EXPIRED" && <Badge tone="warning">{t("Licence expired")}</Badge>}
          {r.unavailableReason === "AWAY" && <Badge tone="warning">{t("Away")}</Badge>}
        </div>
      ),
    },
    { id: "patients", header: t("Active patients"), align: "right", cell: (r) => formatNumber(r.activePatients) },
    {
      id: "cover", header: t("Cover now"),
      cell: (r) =>
        r.gap ? (
          <Badge tone="danger"><ShieldAlert /> {t("Patients uncovered")}</Badge>
        ) : r.coveredNow && showCoverNow(r) ? (
          <span className="text-[13px]">{r.coveredBy.map(fullName).join(", ")}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "covering", header: t("Covering for"), hideBelow: "lg",
      cell: (r) => (r.covering.length ? <span className="text-[13px]">{r.covering.map((c) => (c.absent ? fullName(c.absent) : t("Clinic on-call"))).join(", ")}</span> : <span className="text-muted-foreground">—</span>),
    },
    {
      id: "next", header: t("Next absence"), hideBelow: "xl",
      cell: (r) => {
        const next = r.absences.find((a) => !a.active);
        return next ? <span className="text-[13px]">{formatDate(next.startsAt)} → {formatDate(next.endsAt)}</span> : <span className="text-muted-foreground">—</span>;
      },
    },
    {
      id: "actions", header: "", hideable: false, align: "right",
      cell: (r) => (
        <Can permission="coverage.manage">
          <Button variant="ghost" size="sm" onClick={() => onBook(r.id)}><CalendarPlus /> {t("Book cover")}</Button>
        </Can>
      ),
    },
  ];

  const s = q.data?.summary;
  return (
    <div className="space-y-4">
      <StatGrid>
        <StatCard label={t("Clinicians")} icon={Users} loading={q.isLoading} error={q.error} onRetry={q.refetch} value={formatNumber(s?.clinicians ?? 0)} hint={t("On the platform")} />
        <StatCard label={t("Covered right now")} icon={ShieldCheck} loading={q.isLoading} error={q.error} onRetry={q.refetch} value={formatNumber(s?.currentlyCovered ?? 0)} hint={t("Away, with a replacement")} emphasis="success" />
        <StatCard label={t("On call now")} icon={CalendarClock} loading={q.isLoading} error={q.error} onRetry={q.refetch} value={formatNumber(s?.onCallNow ?? 0)} hint={t("Answering for a clinic")} />
        <StatCard label={t("Uncovered patients")} icon={UserRoundX} loading={q.isLoading} error={q.error} onRetry={q.refetch} value={formatNumber(s?.patientsWithoutCover ?? 0)} hint={s?.gaps ? t.n(s.gaps, "{count} unavailable clinician, nobody covering", "{count} unavailable clinicians, nobody covering") : t("Nobody is left without a clinician")} emphasis={s?.gaps ? "danger" : "success"} live={!!s?.gaps} />
      </StatGrid>
      <Card className="overflow-hidden">
        <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} isLoading={q.isLoading} error={q.error} onRetry={q.refetch} emptyTitle={t("No clinicians yet")} />
      </Card>
    </div>
  );
}

function ShiftsTab() {
  const t = useT();
  const list = useListState<CoverageFilters>({ window: "CURRENT" }, 20, { id: "coverage-shifts", urlKeys: ["window"] });
  const [cancelling, setCancelling] = useState<CoverageShift | null>(null);
  const q = useApiQuery(["coverage", "list", list.params], () => coverageApi.list(list.params), { keepPrevious: true });
  const remove = useApiMutation((id: string) => coverageApi.remove(id), { invalidate: ["coverage", "psychologists", "system"], successMessage: t("Shift cancelled") });

  const columns: Column<CoverageShift>[] = [
    { id: "type", header: t("Type"), hideable: false, cell: (s) => <div><p className="font-medium">{t(TYPE_LABEL[s.type])}</p>{s.clinic && <p className="text-xs text-muted-foreground">{s.clinic.name}</p>}</div> },
    { id: "covering", header: t("Covering"), cell: (s) => fullName(s.covering) },
    { id: "absent", header: t("For"), cell: (s) => (s.absent ? fullName(s.absent) : <span className="text-muted-foreground">{t("Whole clinic")}</span>) },
    { id: "period", header: t("Period"), cell: (s) => <span className="text-[13px]">{formatDateTime(s.startsAt)} → {formatDateTime(s.endsAt)}</span> },
    { id: "state", header: t("State"), cell: (s) => (s.active ? <Badge tone="success">{t("In effect")}</Badge> : new Date(s.startsAt) > new Date() ? <Badge tone="info">{t("Upcoming")}</Badge> : <Badge tone="neutral">{t("Over")}</Badge>) },
    {
      id: "actions", header: "", hideable: false, align: "right",
      cell: (s) =>
        new Date(s.endsAt) > new Date() ? (
          <Can permission="coverage.manage">
            <Button variant="ghost" size="icon-sm" aria-label={t("Cancel shift")} onClick={() => setCancelling(s)}><Trash2 /></Button>
          </Can>
        ) : null,
    },
  ];

  return (
    <Card className="overflow-hidden">
      <FilterBar onReset={list.reset} canReset={list.isFiltered}>
        <SelectFilter label={t("Window")} allLabel={t("In effect now")} value={list.filters.window === "CURRENT" ? undefined : list.filters.window} options={WINDOWS.filter((w) => w.value !== "CURRENT").map((w) => ({ value: w.value, label: t(w.label) }))} onChange={(v) => list.update({ window: (v as CoverageWindow | undefined) ?? "CURRENT" })} />
      </FilterBar>
      <DataTable columns={columns} rows={q.data?.data} rowKey={(s) => s.id} isLoading={q.isLoading} isFetching={q.isFetching} stale={q.isPlaceholder} error={q.error} onRetry={q.refetch} emptyTitle={t("No shifts in this window")} emptyDescription={t("Book absence cover or a clinic on-call shift.")} />
      {q.data && <Pagination page={q.data.page} totalPages={q.data.totalPages} total={q.data.total} limit={q.data.limit} onPageChange={list.setPage} isFetching={q.isFetching} />}
      <ConfirmDialog
        open={!!cancelling}
        onOpenChange={(o) => !o && setCancelling(null)}
        title={t("Cancel this shift?")}
        description={cancelling ? t("{covering} will stop covering {covered} immediately.", { covering: fullName(cancelling.covering), covered: cancelling.absent ? fullName(cancelling.absent) : t("the clinic") }) : undefined}
        confirmLabel={t("Cancel shift")}
        destructive
        isPending={remove.isPending}
        onConfirm={async () => !!cancelling && !!(await remove.mutate(cancelling.id))}
      />
    </Card>
  );
}

export function CoverageView() {
  const t = useT();
  const [booking, setBooking] = useState<{ absentId?: string } | null>(null);
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Coverage")}
        description={t("Who answers for a clinician who cannot. Alerts follow the cover, and the covering clinician can open the patients concerned.")}
        actions={
          <Can permission="coverage.manage">
            <Button size="sm" onClick={() => setBooking({})}><CalendarPlus /> {t("Book cover")}</Button>
          </Can>
        }
      />
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{t("By clinician")}</TabsTrigger>
          <TabsTrigger value="shifts">{t("Shifts")}</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="pt-4"><OverviewTab onBook={(absentId) => setBooking({ absentId })} /></TabsContent>
        <TabsContent value="shifts" className="pt-4"><ShiftsTab /></TabsContent>
      </Tabs>
      {booking && <BookDialog absentId={booking.absentId} onClose={() => setBooking(null)} />}
    </div>
  );
}
