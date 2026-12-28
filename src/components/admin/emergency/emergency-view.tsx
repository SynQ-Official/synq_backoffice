"use client";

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

const INVALIDATE = ["emergency", "crisis-events", "clinical-alerts", "assignments", "dashboard"];
const STATUSES: Array<{ value: EmergencyCaseStatus; label: string }> = [
  { value: "OPEN", label: "Open" },
  { value: "RESOLVED", label: "Resolved" },
];

const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`.trim();

/**
 * The reminder that frames every action on this page: an administrator supervises, a clinician decides. The API itself
 * refuses these routes to anyone but ADMIN, and nothing here can grant access to a family or write a clinical record.
 */
function BoundaryNotice() {
  return (
    <div role="note" className="flex items-start gap-3 rounded-lg border border-info-border bg-info-soft p-4 text-sm text-info">
      <LifeBuoy className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        <strong className="font-semibold">Operational supervision only.</strong> You can move a patient to an active clinician, raise an SOS to the care
        team and close the administrative case. You never act as a clinician: assessment, alerts and follow-up stay with the care team. An administrator
        can never grant family access, and SynQ never contacts emergency services or guardians on its own.
      </p>
    </div>
  );
}

/** A mandatory justification (kept in the audit log). The API refuses fewer than 10 characters. */
function ReasonField({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (next: string) => void; placeholder: string }) {
  const error = value.length > 0 ? reasonError(value) : null;
  return (
    <Field label="Reason" htmlFor={id} hint={`Required · recorded in the audit log · ${value.trim().length}/${REASON_MAX}`} error={error}>
      <Textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={REASON_MAX + 200} />
    </Field>
  );
}

function OpenCaseDialog({ onClose }: { onClose: () => void }) {
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim());
  const [patient, setPatient] = useState<AdminUser | null>(null);
  const [reason, setReason] = useState("");
  const results = useApiQuery(["users", "emergency-search", query], () => usersApi.list({ search: query, limit: 6 }), { enabled: query.length >= 2 && !patient });
  const context = useApiQuery(["emergency", "context", patient?.id], () => emergencyApi.context(patient!.id), { enabled: !!patient, staleTime: 0 });
  const open = useApiMutation(() => emergencyApi.open(patient!.id, reason.trim()), { invalidate: INVALIDATE, successMessage: "Emergency case opened", onSuccess: onClose });
  const ctx = context.data?.data;

  return (
    <FormDialog error={open.error}
      open
      onOpenChange={(o) => !o && onClose()}
      title="Open an emergency case"
      description="Starts an administrative takeover of this patient's care pathway. One open case per patient. Viewing the care team below is recorded in the audit log."
      submitLabel="Open case"
      isPending={open.isPending}
      canSubmit={!!patient && !reasonError(reason) && !ctx?.openCase}
      onSubmit={() => void open.mutate(undefined)}
    >
      <Field label="Patient" htmlFor="em-patient" hint="Search by nickname or patient number.">
        {patient ? (
          <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
            <span className="truncate font-medium">{patientLabel(patient)}</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => { setPatient(null); setSearch(""); }}>Change</Button>
          </div>
        ) : (
          <div className="grid gap-2">
            <Input id="em-patient" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a patient" autoComplete="off" />
            {query.length >= 2 && (
              <ul className="max-h-44 overflow-y-auto rounded-md border" aria-label="Patients found">
                {results.isLoading && <li className="px-3 py-2 text-xs text-muted-foreground">Searching…</li>}
                {(results.data?.data ?? []).map((u) => (
                  <li key={u.id}>
                    <button type="button" onClick={() => setPatient(u)} className="w-full px-3 py-2 text-start text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none">
                      {patientLabel(u)}
                    </button>
                  </li>
                ))}
                {!results.isLoading && (results.data?.data ?? []).length === 0 && <li className="px-3 py-2 text-xs text-muted-foreground">No patient found.</li>}
              </ul>
            )}
          </div>
        )}
      </Field>

      {patient && (
        <div className="grid gap-2 rounded-md bg-muted/50 p-3 text-sm" aria-live="polite">
          {context.isLoading && <p className="text-muted-foreground">Loading the care team…</p>}
          {ctx?.openCase && <p role="alert" className="font-medium text-destructive">An emergency case is already open for this patient.</p>}
          {ctx && (
            <>
              <p className="text-xs text-muted-foreground">{ctx.openCrises} open crisis event{ctx.openCrises === 1 ? "" : "s"} · {ctx.careTeam.length} clinician{ctx.careTeam.length === 1 ? "" : "s"} in the care team</p>
              <ul className="grid gap-1">
                {ctx.careTeam.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium">{fullName(m.psychologist)}</span>
                    {primaryMarker(m) && <Badge tone={primaryMarker(m)?.tone}>{primaryMarker(m)?.label}</Badge>}
                    {m.currentAbsence && <Badge tone="warning"><CalendarOff aria-hidden /> {absenceLabel(m.currentAbsence.kind)} until {formatDateTime(m.currentAbsence.endsAt)}</Badge>}
                  </li>
                ))}
                {ctx.careTeam.length === 0 && <li className="text-muted-foreground">No clinician follows this patient.</li>}
              </ul>
            </>
          )}
        </div>
      )}
      <ReasonField id="em-open-reason" value={reason} onChange={setReason} placeholder="Why does this patient need an emergency takeover?" />
    </FormDialog>
  );
}

function TransferDialog({ emergency, onClose }: { emergency: EmergencyCase; onClose: () => void }) {
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const transfer = useApiMutation(() => emergencyApi.transfer(emergency.id, to, reason.trim()), { invalidate: INVALIDATE, successMessage: "Patient transferred", onSuccess: onClose });
  return (
    <FormDialog error={transfer.error}
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Transfer ${patientLabel(emergency.user)}`}
      description="Hands the patient's follow-up to another active clinician. The previous relationship is kept as ended, records stay with the patient, and the patient is asked to review what they share. The previous clinician's future sessions are cancelled. You do not take clinical decisions."
      submitLabel="Transfer patient"
      isPending={transfer.isPending}
      canSubmit={!!to && !reasonError(reason)}
      onSubmit={() => void transfer.mutate(undefined)}
    >
      <Field label="New clinician" htmlFor="em-transfer-to">
        <ClinicianPicker id="em-transfer-to" value={to} onChange={setTo} exclude={emergency.fromPsychologistId ? [emergency.fromPsychologistId] : []} />
      </Field>
      <ReasonField id="em-transfer-reason" value={reason} onChange={setReason} placeholder="e.g. Primary clinician unreachable during an active crisis" />
    </FormDialog>
  );
}

type ReasonAction = { emergency: EmergencyCase; kind: "sos" | "resolve" };

function ReasonDialog({ action, onClose }: { action: ReasonAction; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const { emergency, kind } = action;
  const run = useApiMutation(() => (kind === "sos" ? emergencyApi.sos(emergency.id, reason.trim()) : emergencyApi.resolve(emergency.id, reason.trim())), {
    invalidate: INVALIDATE,
    successMessage: kind === "sos" ? "SOS raised to the care team" : "Case closed",
    onSuccess: onClose,
  });
  return (
    <FormDialog error={run.error}
      open
      onOpenChange={(o) => !o && onClose()}
      title={kind === "sos" ? `Raise an SOS for ${patientLabel(emergency.user)}` : `Close the case of ${patientLabel(emergency.user)}`}
      description={
        kind === "sos"
          ? "Alerts the patient's care team (or their cover) through the crisis pipeline. It follows the usual SLA and is handled in Crisis events. SynQ does not contact emergency services or guardians."
          : "Ends the administrative takeover only. It does not resolve any crisis or alert: the care team does that."
      }
      submitLabel={kind === "sos" ? "Raise SOS" : "Close case"}
      isPending={run.isPending}
      canSubmit={!reasonError(reason)}
      onSubmit={() => void run.mutate(undefined)}
    >
      <ReasonField id={`em-${kind}-reason`} value={reason} onChange={setReason} placeholder={kind === "sos" ? "What requires the care team's attention now?" : "How was the situation settled?"} />
    </FormDialog>
  );
}

export function EmergencyView() {
  const list = useListState<EmergencyFilters>({ status: "OPEN" }, 20, { id: "emergency-cases", urlKeys: ["status"] });
  const q = useApiQuery(["emergency", "list", list.params], () => emergencyApi.list(list.params), { keepPrevious: true, refetchInterval: 60_000 });
  const roster = useApiQuery(["psychologists", "picker"], () => psychologistsApi.directory({ limit: 100 }));
  const names = new Map((roster.data?.data ?? []).map((c) => [c.id, fullName(c)]));
  const nameOf = (id: string | null) => (id ? names.get(id) ?? "Clinician" : null);
  const [opening, setOpening] = useState(false);
  const [transferring, setTransferring] = useState<EmergencyCase | null>(null);
  const [acting, setActing] = useState<ReasonAction | null>(null);

  const columns: Column<EmergencyCase>[] = [
    {
      id: "patient", header: "Patient", hideable: false,
      cell: (c) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{patientLabel(c.user)}</p>
          <p className="line-clamp-2 text-xs text-muted-foreground">{c.reason}</p>
        </div>
      ),
    },
    { id: "status", header: "Status", cell: (c) => <Badge tone={c.status === "OPEN" ? "danger" : "neutral"}>{c.status === "OPEN" ? "Open" : "Resolved"}</Badge> },
    {
      id: "care", header: "Care team", hideBelow: "lg",
      cell: (c) => (
        <div className="text-[13px]">
          {c.transferredAt ? <p>{nameOf(c.fromPsychologistId) ?? "Previous clinician"} → <strong className="font-medium">{nameOf(c.toPsychologistId) ?? "New clinician"}</strong></p> : <p className="text-muted-foreground">{nameOf(c.fromPsychologistId) ?? "No clinician"}</p>}
          {c.transferredAt && <p className="text-xs text-muted-foreground">Transferred {formatDateTime(c.transferredAt)}</p>}
        </div>
      ),
    },
    {
      id: "sos", header: "SOS", hideBelow: "md",
      cell: (c) => (c.crisisEventId ? <Link href={`/admin/crisis-events?focus=${c.crisisEventId}`} className="text-[13px] font-medium text-primary underline-offset-4 hover:underline">Raised: open crisis</Link> : <span className="text-muted-foreground">—</span>),
    },
    { id: "opened", header: "Opened", hideBelow: "xl", cell: (c) => <span className="text-[13px]">{formatDateTime(c.createdAt)}</span> },
    {
      id: "actions", header: "", hideable: false, align: "right",
      cell: (c) => {
        if (c.status !== "OPEN") return <span className="text-xs text-muted-foreground">{c.resolvedAt ? `Closed ${formatDateTime(c.resolvedAt)}` : "Closed"}</span>;
        const steps = caseSteps(c);
        return (
          <Can permission="emergency.manage">
            <div className="flex flex-wrap justify-end gap-1">
              <Button variant="ghost" size="sm" disabled={steps.transferred} onClick={() => setTransferring(c)}><ArrowRightLeft /> Transfer</Button>
              <Button variant="ghost" size="sm" disabled={steps.sosRaised} onClick={() => setActing({ emergency: c, kind: "sos" })}><Siren /> SOS</Button>
              <Button variant="ghost" size="sm" onClick={() => setActing({ emergency: c, kind: "resolve" })}><CheckCheck /> Close</Button>
            </div>
          </Can>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Emergency cases"
        description="Administrative takeover of a patient's care pathway when the usual route cannot answer: transfer to an active clinician, raise an SOS to the care team, then close the case."
        actions={
          <Can permission="emergency.manage">
            <Button size="sm" onClick={() => setOpening(true)}><Plus /> Open a case</Button>
          </Can>
        }
      />
      <BoundaryNotice />
      <Card className="overflow-hidden">
        <FilterBar onReset={list.reset} canReset={list.isFiltered}>
          <SelectFilter label="Status" allLabel="All cases" value={list.filters.status} options={STATUSES} onChange={(v) => list.update({ status: v as EmergencyCaseStatus | undefined })} />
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
          emptyTitle={list.filters.status === "OPEN" ? "No open emergency case" : "No emergency case"}
          emptyDescription="A case is opened only when a patient needs an administrative takeover."
        />
        {q.data && <Pagination page={q.data.page} totalPages={q.data.totalPages} total={q.data.total} limit={q.data.limit} onPageChange={list.setPage} isFetching={q.isFetching} />}
      </Card>
      {opening && <OpenCaseDialog onClose={() => setOpening(false)} />}
      {transferring && <TransferDialog emergency={transferring} onClose={() => setTransferring(null)} />}
      {acting && <ReasonDialog action={acting} onClose={() => setActing(null)} />}
    </div>
  );
}
