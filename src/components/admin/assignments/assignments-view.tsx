"use client";

import { useT } from "@/i18n/I18nProvider";
import type { T } from "@/i18n/translate";
import { useState } from "react";
import { Crown, MoreHorizontal, Plus, Search, UserRoundX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/admin/shared/confirm-dialog";
import { DataTable, Pagination, type Column } from "@/components/admin/shared/data-table";
import { FilterBar, SelectFilter, optionsFrom } from "@/components/admin/shared/filters";
import { Field, FormDialog } from "@/components/admin/shared/form-dialog";
import { PageHeader } from "@/components/admin/shared/page-header";
import { Can } from "@/components/admin/shared/permission";
import { StatusBadge } from "@/components/admin/shared/status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { useListState } from "@/hooks/admin/use-list-state";
import { isClinicalRole } from "@/lib/clinical-roles";
import { TO_REASSIGN_LABEL } from "@/lib/clinician-status";
import { END_PRIMARY_NOTE, hasNoPrimaryWarning, NO_PRIMARY_LABEL, PROPOSE_CHECKBOX_LABEL, PROPOSE_HINT, primaryActionLabel, primaryMarker, primarySuccessMessage } from "@/lib/primary-clinician";
import { assignmentsApi, type AssignmentFilters } from "@/lib/api/assignments";
import { usersApi } from "@/lib/api/users";
import { ASSIGNMENT_STAGE_META, CLINICIAN_ROLE_LABELS } from "@/lib/constants/status";
import { formatDate, formatRelative, patientRef } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { ASSIGNMENT_STAGES, type PatientAssignment } from "@/types/admin";

const REASON_MAX = 300;
const fullName = (p: { firstName: string; lastName: string }, t: T) => `${p.firstName} ${p.lastName}`.trim() || t("Unnamed clinician");

function AssignDialog({ open, onOpenChange, patientId, primary }: { open: boolean; onOpenChange: (open: boolean) => void; patientId?: string; primary?: boolean }) {
  const t = useT();
  const [term, setTerm] = useState("");
  const [picked, setPatient] = useState<{ id: string; label: string } | null>(null);
  // Coming from a crisis: the patient is already known, the admin only chooses the clinician.
  const preset = useApiQuery(patientId && !picked ? ["users", "assign-preset", patientId] : null, () => usersApi.get(patientId!));
  const patient = picked ?? (preset.data ? { id: preset.data.id, label: `${patientRef(preset.data.patientNumber)} · ${preset.data.nickname}` } : null);
  const [psychologistId, setPsychologistId] = useState("");
  const [isPrimary, setPrimary] = useState(!!primary);

  const search = term.trim();
  const patients = useApiQuery(search.length >= 2 && !patient ? ["users", "assign-picker", search] : null, () =>
    usersApi.list({ search, status: "ACTIVE", limit: 6 }),
  );
  const clinicians = useApiQuery(open ? ["assignments", "directory", "active-picker", "clinical"] : null, () =>
    assignmentsApi.directory({ status: "ACTIVE", limit: 100, clinical: true }),
  );

  const mutation = useApiMutation(
    () => assignmentsApi.create({ userId: patient!.id, psychologistId, isPrimary: isPrimary || undefined }),
    {
      invalidate: ["assignments"],
      successMessage: t("Request sent to the clinician — the patient is asked once they accept"),
      onSuccess: () => onOpenChange(false),
    },
  );

  return (
    <FormDialog error={mutation.error}
      open={open}
      onOpenChange={onOpenChange}
      title={t("Assign a patient")}
      description={t("The clinician accepts or declines first; the patient is then asked for consent. Care starts only when both have said yes. Recorded in the audit log.")}
      submitLabel={t("Create assignment")}
      isPending={mutation.isPending}
      canSubmit={!!patient && !!psychologistId}
      onSubmit={() => void mutation.mutate(undefined)}
    >
      <Field label={t("Patient")} htmlFor="assign-patient" hint={t("Search by nickname or email (active patients only).")}>
        {patient ? (
          <div className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
            <span>{patient.label}</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => setPatient(null)}>
              {t("Change")}
            </Button>
          </div>
        ) : (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" aria-hidden />
              <Input id="assign-patient" className="pl-8" value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t("Search patients…")} />
            </div>
            {patients.data && (
              <ul className="divide-y overflow-hidden rounded-md border">
                {patients.data.data.length === 0 && <li className="px-3 py-2 text-[13px] text-muted-foreground">{t("No matching active patient.")}</li>}
                {patients.data.data.map((u) => (
                  <li key={u.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-accent"
                      onClick={() => setPatient({ id: u.id, label: `${patientRef(u.patientNumber)} · ${u.nickname}` })}
                    >
                      <span>{u.nickname}</span>
                      <span className="text-xs text-muted-foreground">{patientRef(u.patientNumber)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Field>
      <Field label={t("Clinician")} htmlFor="assign-clinician" hint={t("Only active clinicians can receive patients. Care coordinators are not listed.")}>
        <Select value={psychologistId} onValueChange={setPsychologistId}>
          <SelectTrigger id="assign-clinician">
            <SelectValue placeholder={clinicians.isLoading ? t("Loading…") : t("Select a clinician")} />
          </SelectTrigger>
          <SelectContent>
            {clinicians.data?.data.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {fullName(c, t)} · {t(CLINICIAN_ROLE_LABELS[c.clinicalRole])} · {t("{count} active", { count: c.activeCaseload })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <label className="flex items-center gap-2 text-[13px]">
        <input type="checkbox" checked={isPrimary} onChange={(e) => setPrimary(e.target.checked)} className="size-4 accent-primary" />
        {t(PROPOSE_CHECKBOX_LABEL)}
      </label>
      <p className="-mt-2 text-xs text-muted-foreground">{t(PROPOSE_HINT)}</p>
    </FormDialog>
  );
}

function AssignmentsTab({ focus }: { focus?: string }) {
  const t = useT();
  const list = useListState<AssignmentFilters>({ stage: undefined, psychologistId: undefined }, 20, { id: "assignments", urlKeys: ["stage", "psychologistId"] });
  const [ending, setEnding] = useState<PatientAssignment | null>(null);
  // Deep link (e.g. from a notification): narrow the list to that one assignment until the admin clears it.
  const [focusId, setFocusId] = useState(focus);
  const params = focusId ? { ...list.params, id: focusId } : list.params;
  const q = useApiQuery(["assignments", "list", params], () => assignmentsApi.list(params), { keepPrevious: true });

  const end = useApiMutation((v: { id: string; reason: string }) => assignmentsApi.end(v.id, v.reason), {
    invalidate: ["assignments"],
    successMessage: t("Assignment ended"),
  });
  const primary = useApiMutation((v: { id: string; status: string }) => assignmentsApi.makePrimary(v.id), {
    invalidate: ["assignments"],
    successMessage: (_result, v) => primarySuccessMessage(v.status, t),
  });

  const columns: Column<PatientAssignment>[] = [
    {
      id: "patient",
      header: t("Patient"),
      hideable: false,
      cell: (a) => (
        <div>
          <p className="font-medium">{a.user.nickname}</p>
          <p className="text-xs text-muted-foreground">{patientRef(a.user.patientNumber)}</p>
          {hasNoPrimaryWarning(a.patientHasPrimary) && <Badge tone="warning" className="mt-1">{t(NO_PRIMARY_LABEL)}</Badge>}
        </div>
      ),
    },
    {
      id: "clinician",
      header: t("Clinician"),
      cell: (a) => (
        <div>
          <p className="flex items-center gap-1.5">
            {fullName(a.psychologist, t)}
            {a.status === "ACTIVE" && a.isPrimary && <Crown className="size-3.5 text-brand-gold" aria-label={t("Primary clinician")} />}
          </p>
          {primaryMarker(a, t)?.tone === "neutral" && <p className="text-xs font-medium text-muted-foreground">{primaryMarker(a, t)?.label}</p>}
          <p className="text-xs text-muted-foreground">{t(CLINICIAN_ROLE_LABELS[a.psychologist.clinicalRole])}</p>
        </div>
      ),
    },
    {
      id: "stage",
      header: t("Stage"),
      cell: (a) => (
        <div>
          <StatusBadge value={a.stage} meta={ASSIGNMENT_STAGE_META} />
          {a.stage === "AWAITING_CLINICIAN" && (
            <p className={cn("mt-0.5 text-xs text-muted-foreground", Date.now() - new Date(a.assignedAt).getTime() > 48 * 3_600_000 && "font-medium text-warning")}>
              {t("asked {when}", { when: formatRelative(a.assignedAt) })}
            </p>
          )}
          {a.stage === "DECLINED" && a.declineReason && <p className="mt-0.5 max-w-56 truncate text-xs text-muted-foreground" title={a.declineReason}>{a.declineReason}</p>}
        </div>
      ),
    },
    { id: "assigned", header: t("Assigned"), hideBelow: "md", cell: (a) => formatDate(a.assignedAt) },
    { id: "accepted", header: t("Clinician replied"), hideBelow: "lg", cell: (a) => formatDate(a.psychologistAcceptedAt ?? a.psychologistDeclinedAt) },
    { id: "consent", header: t("Patient consent"), hideBelow: "xl", cell: (a) => formatDate(a.consentedAt) },
    { id: "by", header: t("Assigned by"), hideBelow: "xl", cell: (a) => a.assignedBy?.email ?? "—" },
    {
      id: "actions",
      header: "",
      hideable: false,
      align: "right",
      cell: (a) =>
        a.status === "ENDED" ? (
          <span className="text-xs text-muted-foreground" title={a.endReason ?? undefined}>
            {t("Ended {date}", { date: formatDate(a.endedAt) })}
          </span>
        ) : (
          <Can permission="assignments.manage">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={t("Assignment actions")}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {!a.isPrimary && isClinicalRole(a.psychologist.clinicalRole) && (
                  <DropdownMenuItem onSelect={() => void primary.mutate({ id: a.id, status: a.status })}>
                    <Crown /> {primaryActionLabel(a.status, t)}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem className="text-destructive" onSelect={() => setEnding(a)}>
                  <UserRoundX /> {t("End assignment")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </Can>
        ),
    },
  ];

  return (
    <Card className="overflow-hidden">
      {focusId && (
        <div className="flex items-center justify-between gap-3 border-b bg-accent/40 px-4 py-2 text-[13px]">
          <span>{t("Showing a single assignment.")}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => setFocusId(undefined)}>
            {t("Show all assignments")}
          </Button>
        </div>
      )}
      <FilterBar onReset={list.reset} canReset={list.isFiltered}>
        <SelectFilter
          label={t("Stage")}
          value={list.filters.stage}
          options={optionsFrom(ASSIGNMENT_STAGES, ASSIGNMENT_STAGE_META)}
          onChange={(v) => list.update({ stage: v as AssignmentFilters["stage"] })}
        />
      </FilterBar>
      <DataTable
        columns={columns}
        rows={q.data?.data}
        rowKey={(a) => a.id}
        isLoading={q.isLoading}
        isFetching={q.isFetching}
        stale={q.isPlaceholder}
        error={q.error}
        onRetry={q.refetch}
        emptyTitle={t("No assignments")}
        emptyDescription={t("Assign a patient to an active clinician to start a care relationship.")}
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
      <ConfirmDialog
        open={!!ending}
        onOpenChange={(o) => !o && setEnding(null)}
        title={t("End this assignment?")}
        description={ending ? `${t("{patient} will no longer be followed by {clinician}.", { patient: ending.user.nickname, clinician: fullName(ending.psychologist, t) })} ${t(END_PRIMARY_NOTE)}` : undefined}
        confirmLabel={t("End assignment")}
        destructive
        reason={{ label: t("Reason"), placeholder: t("Why is this assignment ending?"), maxLength: REASON_MAX }}
        isPending={end.isPending}
        onConfirm={async (reason) => {
          if (!ending) return false;
          const result = await end.mutate({ id: ending.id, reason });
          return result !== undefined;
        }}
      />
    </Card>
  );
}

/** Follow-ups and waiting requests of departed clinicians: a row stays until the new clinician and then the patient have accepted. */
function ToReassignTab() {
  const t = useT();
  const list = useListState<AssignmentFilters>({ toReassign: true }, 20);
  const [reassigning, setReassigning] = useState<PatientAssignment | null>(null);
  const q = useApiQuery(["assignments", "list", list.params], () => assignmentsApi.list(list.params), { keepPrevious: true });

  const columns: Column<PatientAssignment>[] = [
    { id: "patient", header: t("Patient code"), hideable: false, cell: (a) => <span className="font-mono text-xs">{patientRef(a.user.patientNumber)}</span> },
    { id: "clinician", header: t("Unavailable clinician"), cell: (a) => fullName(a.psychologist, t) },
    { id: "stage", header: t("Stage"), cell: (a) => <><StatusBadge value={a.stage} meta={ASSIGNMENT_STAGE_META} />{a.stage !== "ACTIVE" && a.transferFromId && <p className="mt-0.5 text-xs text-muted-foreground">{t("Transfer from a colleague")}</p>}</> },
    { id: "since", header: t("Since"), cell: (a) => formatDate(a.consentedAt ?? a.assignedAt) },
    {
      id: "primary",
      header: t("Other primary clinician"),
      cell: (a) => (hasNoPrimaryWarning(a.patientHasPrimary) ? <Badge tone="warning">{t(NO_PRIMARY_LABEL)}</Badge> : t("Yes")),
    },
    {
      id: "actions",
      header: "",
      hideable: false,
      align: "right",
      cell: (a) => (
        <Can permission="assignments.manage">
          <Button variant="outline" size="sm" onClick={() => setReassigning(a)}>
            {t("Reassign")}
          </Button>
        </Can>
      ),
    },
  ];

  return (
    <Card className="overflow-hidden">
      <DataTable
        columns={columns}
        rows={q.data?.data}
        rowKey={(a) => a.id}
        isLoading={q.isLoading}
        isFetching={q.isFetching}
        stale={q.isPlaceholder}
        error={q.error}
        onRetry={q.refetch}
        emptyTitle={t("Nothing to reassign")}
        emptyDescription={t("No follow-up or request is still held by a deactivated clinician.")}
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
      {reassigning && <AssignDialog open onOpenChange={(o) => !o && setReassigning(null)} patientId={reassigning.user.id} primary={reassigning.stage === "ACTIVE" || !!reassigning.transferFromId || hasNoPrimaryWarning(reassigning.patientHasPrimary)} />}
    </Card>
  );
}

export function AssignmentsView({ focus, assignPatientId, view }: { focus?: string; assignPatientId?: string; view?: string }) {
  const t = useT();
  const [assigning, setAssigning] = useState(!!assignPatientId);
  const [tab, setTab] = useState(view === "to-reassign" ? "to-reassign" : "all");
  const departed = useApiQuery(["assignments", "list", "to-reassign-count"], () => assignmentsApi.list({ toReassign: true, limit: 1 }));
  const selectTab = (value: string) => {
    setTab(value);
    const url = new URL(window.location.href);
    if (value === "all") url.searchParams.delete("view");
    else url.searchParams.set("view", value);
    window.history.replaceState(null, "", url);
  };
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Care assignments")}
        description={t("Who follows which patient. Metadata only — clinical content stays with clinicians.")}
        actions={
          <Can permission="assignments.manage">
            <Button size="sm" onClick={() => setAssigning(true)}>
              <Plus /> {t("Assign patient")}
            </Button>
          </Can>
        }
      />
      <Tabs value={tab} onValueChange={selectTab}>
        <TabsList>
          <TabsTrigger value="all">{t("All assignments")}</TabsTrigger>
          <TabsTrigger value="to-reassign">
            {t(TO_REASSIGN_LABEL)}
            {departed.data && <Badge tone={departed.data.total ? "warning" : "neutral"}>{departed.data.total}</Badge>}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="all">
          <AssignmentsTab focus={focus} />
        </TabsContent>
        <TabsContent value="to-reassign">
          <ToReassignTab />
        </TabsContent>
      </Tabs>
      {assigning && <AssignDialog open onOpenChange={setAssigning} patientId={assignPatientId} />}
    </div>
  );
}
