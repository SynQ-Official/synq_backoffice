"use client";

import { msg } from "@/i18n/translate";
import { useDeferredValue, useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, CalendarOff, CheckCheck, LifeBuoy, Plus, Siren } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ClinicianPicker } from "@/components/admin/shared/clinician-picker";
import { DataTable, Pagination, type Column } from "@/components/admin/shared/data-table";
import { FilterBar, SelectFilter } from "@/components/admin/shared/filters";
import { Field, FormDialog } from "@/components/admin/shared/form-dialog";
import { PageHeader } from "@/components/admin/shared/page-header";
import { Can } from "@/components/admin/shared/permission";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { useListState } from "@/hooks/admin/use-list-state";
import { psychologistsApi } from "@/lib/api/assignments";
import { emergencyApi, type EmergencyFilters } from "@/lib/api/emergency";
import { usersApi } from "@/lib/api/users";
import { absenceLabel, caseSteps, patientLabel, reasonError, REASON_MAX } from "@/lib/emergency";
import { primaryMarker } from "@/lib/primary-clinician";
import { formatDateTime } from "@/lib/formatters";
import type { AdminUser, EmergencyCase, EmergencyCaseStatus } from "@/types/admin";
import { useT } from "@/i18n/I18nProvider";

const INVALIDATE = ["emergency", "crisis-events", "clinical-alerts", "assignments", "dashboard"];
const STATUSES: Array<{ value: EmergencyCaseStatus; label: string }> = [
  { value: "OPEN", label: msg("Open") },
  { value: "RESOLVED", label: msg("Resolved") },
];

const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`.trim();

/**
 * The reminder that frames every action on this page: an administrator supervises, a clinician decides. The API itself
 * refuses these routes to anyone but ADMIN, and nothing here can grant access to a family or write a clinical record.
 */
function BoundaryNotice() {
  const t = useT();
  return (
    <div role="note" className="flex items-start gap-3 rounded-lg border border-info-border bg-info-soft p-4 text-sm text-info">
      <LifeBuoy className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        <strong className="font-semibold">{t("Operational supervision only.")}</strong> {t("You can move a patient to an active clinician, raise an SOS to the care team and close the administrative case. You never act as a clinician: assessment, alerts and follow-up stay with the care team. An administrator can never grant family access, and SynQ never contacts emergency services or guardians on its own.")}
      </p>
    </div>
  );
}

/** A mandatory justification (kept in the audit log). The API refuses fewer than 10 characters. */
function ReasonField({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (next: string) => void; placeholder: string }) {
  const t = useT();
  const error = value.length > 0 ? reasonError(value, t) : null;
  return (
    <Field label={t("Reason")} htmlFor={id} hint={t("Required · recorded in the audit log · {length}/{max}", { length: value.trim().length, max: REASON_MAX })} error={error}>
      <Textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={REASON_MAX + 200} />
    </Field>
  );
}

function OpenCaseDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim());
  const [patient, setPatient] = useState<AdminUser | null>(null);
  const [reason, setReason] = useState("");
  const results = useApiQuery(["users", "emergency-search", query], () => usersApi.list({ search: query, limit: 6 }), { enabled: query.length >= 2 && !patient });
  const context = useApiQuery(["emergency", "context", patient?.id], () => emergencyApi.context(patient!.id), { enabled: !!patient, staleTime: 0 });
  const open = useApiMutation(() => emergencyApi.open(patient!.id, reason.trim()), { invalidate: INVALIDATE, successMessage: t("Emergency case opened"), onSuccess: onClose });
  const ctx = context.data?.data;

  return (
    <FormDialog error={open.error}
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("Open an emergency case")}
      description={t("Starts an administrative takeover of this patient's care pathway. One open case per patient. Viewing the care team below is recorded in the audit log.")}
      submitLabel={t("Open case")}
      isPending={open.isPending}
      canSubmit={!!patient && !reasonError(reason, t) && !ctx?.openCase}
      onSubmit={() => void open.mutate(undefined)}
    >
      <Field label={t("Patient")} htmlFor="em-patient" hint={t("Search by nickname or patient number.")}>
        {patient ? (
          <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
            <span className="truncate font-medium">{patientLabel(patient)}</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => { setPatient(null); setSearch(""); }}>{t("Change")}</Button>
          </div>
        ) : (
          <div className="grid gap-2">
            <Input id="em-patient" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search a patient")} autoComplete="off" />
            {query.length >= 2 && (
              <ul className="max-h-44 overflow-y-auto rounded-md border" aria-label={t("Patients found")}>
                {results.isLoading && <li className="px-3 py-2 text-xs text-muted-foreground">{t("Searching…")}</li>}
                {(results.data?.data ?? []).map((u) => (
                  <li key={u.id}>
                    <button type="button" onClick={() => setPatient(u)} className="w-full px-3 py-2 text-start text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none">
                      {patientLabel(u)}
                    </button>
                  </li>
                ))}
                {!results.isLoading && (results.data?.data ?? []).length === 0 && <li className="px-3 py-2 text-xs text-muted-foreground">{t("No patient found.")}</li>}
              </ul>
            )}
          </div>
        )}
      </Field>

      {patient && (
        <div className="grid gap-2 rounded-md bg-muted/50 p-3 text-sm" aria-live="polite">
          {context.isLoading && <p className="text-muted-foreground">{t("Loading the care team…")}</p>}
          {ctx?.openCase && <p role="alert" className="font-medium text-destructive">{t("An emergency case is already open for this patient.")}</p>}
          {ctx && (
            <>
              <p className="text-xs text-muted-foreground">{t.n(ctx.openCrises, "{count} open crisis event", "{count} open crisis events")} · {t.n(ctx.careTeam.length, "{count} clinician in the care team", "{count} clinicians in the care team")}</p>
              <ul className="grid gap-1">
                {ctx.careTeam.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium">{fullName(m.psychologist)}</span>
                    {primaryMarker(m, t) && <Badge tone={primaryMarker(m, t)?.tone}>{primaryMarker(m, t)?.label}</Badge>}
                    {m.currentAbsence && <Badge tone="warning"><CalendarOff aria-hidden /> {t("{absence} until {date}", { absence: absenceLabel(m.currentAbsence.kind, t), date: formatDateTime(m.currentAbsence.endsAt) })}</Badge>}
                  </li>
                ))}
                {ctx.careTeam.length === 0 && <li className="text-muted-foreground">{t("No clinician follows this patient.")}</li>}
              </ul>
            </>
          )}
        </div>
      )}
      <ReasonField id="em-open-reason" value={reason} onChange={setReason} placeholder={t("Why does this patient need an emergency takeover?")} />
    </FormDialog>
  );
}

function TransferDialog({ emergency, onClose }: { emergency: EmergencyCase; onClose: () => void }) {
  const t = useT();
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const transfer = useApiMutation(() => emergencyApi.transfer(emergency.id, to, reason.trim()), { invalidate: INVALIDATE, successMessage: t("Patient transferred"), onSuccess: onClose });
  return (
    <FormDialog error={transfer.error}
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("Transfer {patient}", { patient: patientLabel(emergency.user) })}
      description={t("Hands the patient's follow-up to another active clinician. The previous relationship is kept as ended, records stay with the patient, and the patient is asked to review what they share. The previous clinician's future sessions are cancelled. You do not take clinical decisions.")}
      submitLabel={t("Transfer patient")}
      isPending={transfer.isPending}
      canSubmit={!!to && !reasonError(reason, t)}
      onSubmit={() => void transfer.mutate(undefined)}
    >
      <Field label={t("New clinician")} htmlFor="em-transfer-to">
        <ClinicianPicker id="em-transfer-to" value={to} onChange={setTo} exclude={emergency.fromPsychologistId ? [emergency.fromPsychologistId] : []} />
      </Field>
      <ReasonField id="em-transfer-reason" value={reason} onChange={setReason} placeholder={t("e.g. Primary clinician unreachable during an active crisis")} />
    </FormDialog>
  );
}

type ReasonAction = { emergency: EmergencyCase; kind: "sos" | "resolve" };

function ReasonDialog({ action, onClose }: { action: ReasonAction; onClose: () => void }) {
  const t = useT();
  const [reason, setReason] = useState("");
  const { emergency, kind } = action;
  const run = useApiMutation(() => (kind === "sos" ? emergencyApi.sos(emergency.id, reason.trim()) : emergencyApi.resolve(emergency.id, reason.trim())), {
    invalidate: INVALIDATE,
    successMessage: kind === "sos" ? t("SOS raised to the care team") : t("Case closed"),
    onSuccess: onClose,
  });
  return (
    <FormDialog error={run.error}
      open
      onOpenChange={(o) => !o && onClose()}
      title={kind === "sos" ? t("Raise an SOS for {patient}", { patient: patientLabel(emergency.user) }) : t("Close the case of {patient}", { patient: patientLabel(emergency.user) })}
      description={
        kind === "sos"
          ? t("Alerts the patient's care team (or their cover) through the crisis pipeline. It follows the usual SLA and is handled in Crisis events. SynQ does not contact emergency services or guardians.")
          : t("Ends the administrative takeover only. It does not resolve any crisis or alert: the care team does that.")
      }
      submitLabel={kind === "sos" ? t("Raise SOS") : t("Close case")}
      isPending={run.isPending}
      canSubmit={!reasonError(reason, t)}
      onSubmit={() => void run.mutate(undefined)}
    >
      <ReasonField id={`em-${kind}-reason`} value={reason} onChange={setReason} placeholder={kind === "sos" ? t("What requires the care team's attention now?") : t("How was the situation settled?")} />
    </FormDialog>
  );
}

export function EmergencyView() {
  const t = useT();
  const list = useListState<EmergencyFilters>({ status: "OPEN" }, 20, { id: "emergency-cases", urlKeys: ["status"] });
  const q = useApiQuery(["emergency", "list", list.params], () => emergencyApi.list(list.params), { keepPrevious: true, refetchInterval: 60_000 });
  const roster = useApiQuery(["psychologists", "picker"], () => psychologistsApi.directory({ limit: 100 }));
  const names = new Map((roster.data?.data ?? []).map((c) => [c.id, fullName(c)]));
  const nameOf = (id: string | null) => (id ? names.get(id) ?? t("Clinician") : null);
  const [opening, setOpening] = useState(false);
  const [transferring, setTransferring] = useState<EmergencyCase | null>(null);
  const [acting, setActing] = useState<ReasonAction | null>(null);

  const columns: Column<EmergencyCase>[] = [
    {
      id: "patient", header: t("Patient"), hideable: false,
      cell: (c) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{patientLabel(c.user)}</p>
          <p className="line-clamp-2 text-xs text-muted-foreground">{c.reason}</p>
        </div>
      ),
    },
    { id: "status", header: t("Status"), cell: (c) => <Badge tone={c.status === "OPEN" ? "danger" : "neutral"}>{c.status === "OPEN" ? t("Open") : t("Resolved")}</Badge> },
    {
      id: "care", header: t("Care team"), hideBelow: "lg",
      cell: (c) => (
        <div className="text-[13px]">
          {c.transferredAt ? <p>{nameOf(c.fromPsychologistId) ?? t("Previous clinician")} → <strong className="font-medium">{nameOf(c.toPsychologistId) ?? t("New clinician")}</strong></p> : <p className="text-muted-foreground">{nameOf(c.fromPsychologistId) ?? t("No clinician")}</p>}
          {c.transferredAt && <p className="text-xs text-muted-foreground">{t("Transferred {date}", { date: formatDateTime(c.transferredAt) })}</p>}
        </div>
      ),
    },
    {
      id: "sos", header: "SOS", hideBelow: "md",
      cell: (c) => (c.crisisEventId ? <Link href={`/admin/crisis-events?focus=${c.crisisEventId}`} className="text-[13px] font-medium text-primary underline-offset-4 hover:underline">{t("Raised: open crisis")}</Link> : <span className="text-muted-foreground">—</span>),
    },
    { id: "opened", header: t("Opened"), hideBelow: "xl", cell: (c) => <span className="text-[13px]">{formatDateTime(c.createdAt)}</span> },
    {
      id: "actions", header: "", hideable: false, align: "right",
      cell: (c) => {
        if (c.status !== "OPEN") return <span className="text-xs text-muted-foreground">{c.resolvedAt ? t("Closed {date}", { date: formatDateTime(c.resolvedAt) }) : t("Closed")}</span>;
        const steps = caseSteps(c);
        return (
          <Can permission="emergency.manage">
            <div className="flex flex-wrap justify-end gap-1">
              <Button variant="ghost" size="sm" disabled={steps.transferred} onClick={() => setTransferring(c)}><ArrowRightLeft /> {t("Transfer")}</Button>
              <Button variant="ghost" size="sm" disabled={steps.sosRaised} onClick={() => setActing({ emergency: c, kind: "sos" })}><Siren /> SOS</Button>
              <Button variant="ghost" size="sm" onClick={() => setActing({ emergency: c, kind: "resolve" })}><CheckCheck /> {t("Close")}</Button>
            </div>
          </Can>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Emergency cases")}
        description={t("Administrative takeover of a patient's care pathway when the usual route cannot answer: transfer to an active clinician, raise an SOS to the care team, then close the case.")}
        actions={
          <Can permission="emergency.manage">
            <Button size="sm" onClick={() => setOpening(true)}><Plus /> {t("Open a case")}</Button>
          </Can>
        }
      />
      <BoundaryNotice />
      <Card className="overflow-hidden">
        <FilterBar onReset={list.reset} canReset={list.isFiltered}>
          <SelectFilter label={t("Status")} allLabel={t("All cases")} value={list.filters.status} options={STATUSES.map((s) => ({ ...s, label: t(s.label) }))} onChange={(v) => list.update({ status: v as EmergencyCaseStatus | undefined })} />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={q.data?.data}
          rowKey={(c) => c.id}
          isLoading={q.isLoading}
          isFetching={q.isFetching}
          stale={q.isPlaceholder}
          error={q.error}
          onRetry={q.refetch}
          emptyTitle={list.filters.status === "OPEN" ? t("No open emergency case") : t("No emergency case")}
          emptyDescription={t("A case is opened only when a patient needs an administrative takeover.")}
        />
        {q.data && <Pagination page={q.data.page} totalPages={q.data.totalPages} total={q.data.total} limit={q.data.limit} onPageChange={list.setPage} isFetching={q.isFetching} />}
      </Card>
      {opening && <OpenCaseDialog onClose={() => setOpening(false)} />}
      {transferring && <TransferDialog emergency={transferring} onClose={() => setTransferring(null)} />}
      {acting && <ReasonDialog action={acting} onClose={() => setActing(null)} />}
    </div>
  );
}
