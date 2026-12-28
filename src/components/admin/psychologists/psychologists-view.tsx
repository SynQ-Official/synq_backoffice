"use client";

import { useT } from "@/i18n/I18nProvider";
import type { T } from "@/i18n/translate";
import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CalendarClock, Clock, Mail, Pencil, Plus, ShieldAlert, ShieldCheck, UserCog, UserRoundCheck, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/admin/shared/confirm-dialog";
import { DataTable, Pagination, type Column } from "@/components/admin/shared/data-table";
import { DetailDrawer, DetailRow, DetailSection } from "@/components/admin/shared/detail";
import { FilterBar, SearchInput, SelectFilter, optionsFrom } from "@/components/admin/shared/filters";
import { Field, FormDialog } from "@/components/admin/shared/form-dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/admin/shared/page-header";
import { Can } from "@/components/admin/shared/permission";
import { ErrorState } from "@/components/admin/shared/states";
import { StatCard, StatGrid } from "@/components/admin/shared/stat-card";
import { RiskBadge, StatusBadge } from "@/components/admin/shared/status-badge";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { useListState } from "@/hooks/admin/use-list-state";
import { psychologistsApi, type DirectoryFilters } from "@/lib/api/assignments";
import { clinicsApi } from "@/lib/api/operations";
import { isClinicalRole } from "@/lib/clinical-roles";
import { statusConfirmText, statusResultMessage, TO_REASSIGN_HREF, TO_REASSIGN_LABEL } from "@/lib/clinician-status";
import { clinicianPayload, CLINICIAN_LANGUAGES, type ClinicianCreateInput, type ClinicianDraft, type ClinicianField } from "@/lib/clinician-form";
import { checkPhone } from "@/lib/phone";
import { errorFor, fieldMessage } from "@/lib/field-errors";
import { ALERT_TYPE_META, CLINICIAN_ROLE_LABELS, LANGUAGE_LABELS, LICENSE_STATUS_META, PSYCHOLOGIST_STATUS_META } from "@/lib/constants/status";
import { formatDate, formatDateTime, formatNumber, formatRelative, humanize } from "@/lib/formatters";
import { openAlertsOf, roleChangeToast } from "@/lib/role-change";
import { cn } from "@/lib/utils";
import { PSYCHOLOGIST_STATUSES, type AlertType, type ClinicianRole, type PsychologistDetail, type PsychologistDirectoryEntry, type PsychologistStatus, type RiskLevel } from "@/types/admin";

const fullName = (p: { firstName: string; lastName: string }, t: T) => `${p.firstName} ${p.lastName}`.trim() || t("Unnamed clinician");
const ROLES = Object.keys(CLINICIAN_ROLE_LABELS) as ClinicianRole[];
const hoursSince = (iso: string | null) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000) : 0);

function Tile({ label, value, hint, tone }: { label: string; value: string | number; hint?: string; tone?: "warning" | "danger" }) {
  return (
    <div className={cn("rounded-lg border px-3 py-2.5", tone === "danger" && "border-destructive-border bg-destructive-soft", tone === "warning" && "border-warning-border bg-warning-soft")}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

const EMPTY_CLINICIAN: ClinicianDraft = { email: "", firstName: "", lastName: "", clinicalRole: "PSYCHOLOGIST", clinicId: "", licenseNumber: "", language: "EN", phone: "" };

/** Admin creates a clinician: the API e-mails a link to choose a password. Field errors show on their field. */
function CreateClinicianDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const clinics = useApiQuery(["clinics", "list"], () => clinicsApi.list());
  const [draft, setDraft] = useState<ClinicianDraft>(EMPTY_CLINICIAN);
  const [showErrors, setShowErrors] = useState(false);
  const check = clinicianPayload(draft, (raw) => checkPhone(raw, "contact").ok, t);
  const m = useApiMutation(
    (input: ClinicianCreateInput) => psychologistsApi.create(input),
    { invalidate: ["psychologists", "assignments", "coverage"], successMessage: (result) => (result.invite === "SENT" ? t("Clinician created. The activation link was sent.") : t("Clinician created, but the e-mail did NOT leave. Use Send the link again.")), onSuccess: onClose },
  );
  const set = <K extends keyof ClinicianDraft>(key: K, value: ClinicianDraft[K]) => {
    m.reset();
    setDraft((d) => ({ ...d, [key]: value }));
  };
  // The API's refusal for a field, shown until that field is edited.
  const refusal = (field: ClinicianField) => {
    const e = m.error ? errorFor(m.error.fieldErrors, field) : undefined;
    return e ? fieldMessage(e.code, t) : undefined;
  };
  const shown = (field: ClinicianField) => (showErrors && !check.ok ? check.errors[field] : undefined) ?? refusal(field);
  const submit = () => {
    if (!check.ok) { setShowErrors(true); return; }
    void m.mutate(check.input);
  };
  return (
    <FormDialog error={m.error} open onOpenChange={(o) => !o && onClose()} title={t("New clinician")} description={t("The clinician receives a link by email to choose their own password. No password is shown or set here.")} submitLabel={t("Create clinician")} isPending={m.isPending} onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("First name")} htmlFor="cl-first" error={shown("firstName")}><Input id="cl-first" value={draft.firstName} onChange={(e) => set("firstName", e.target.value)} /></Field>
        <Field label={t("Last name")} htmlFor="cl-last" error={shown("lastName")}><Input id="cl-last" value={draft.lastName} onChange={(e) => set("lastName", e.target.value)} /></Field>
      </div>
      <Field label={t("Email")} htmlFor="cl-email" error={shown("email")}><Input id="cl-email" type="email" inputMode="email" autoComplete="off" value={draft.email} onChange={(e) => set("email", e.target.value)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Clinic")} htmlFor="cl-clinic" error={shown("clinicId")}>
          <Select value={draft.clinicId || undefined} onValueChange={(v) => set("clinicId", v)}>
            <SelectTrigger id="cl-clinic"><SelectValue placeholder={t("Choose a clinic")} /></SelectTrigger>
            <SelectContent>{clinics.data?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label={t("Clinical role")} htmlFor="cl-role" error={shown("clinicalRole")}>
          <Select value={draft.clinicalRole} onValueChange={(v) => set("clinicalRole", v)}>
            <SelectTrigger id="cl-role"><SelectValue /></SelectTrigger>
            <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{t(CLINICIAN_ROLE_LABELS[r])}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Licence number")} htmlFor="cl-licence" error={shown("licenseNumber")} hint={t("Optional.")}><Input id="cl-licence" value={draft.licenseNumber} onChange={(e) => set("licenseNumber", e.target.value)} /></Field>
        <Field label={t("Language")} htmlFor="cl-language" error={shown("language")}>
          <Select value={draft.language} onValueChange={(v) => set("language", v)}>
            <SelectTrigger id="cl-language"><SelectValue /></SelectTrigger>
            <SelectContent>{CLINICIAN_LANGUAGES.map((l) => <SelectItem key={l} value={l}>{t(LANGUAGE_LABELS[l])}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
      </div>
      <Field label={t("Phone")} htmlFor="cl-phone" error={shown("phoneNumber")} hint={t("Optional. International format, e.g. +971 50 123 4567.")}><Input id="cl-phone" type="tel" inputMode="tel" value={draft.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
    </FormDialog>
  );
}

/** Sends the set-password link again to a clinician. */
function ResendLinkButton({ id }: { id: string }) {
  const t = useT();
  const m = useApiMutation(() => psychologistsApi.invite(id), { successMessage: (result) => (result.invite === "SENT" ? t("Link sent again.") : t("The e-mail did NOT leave. Check the address and the mail service, then try again.")) });
  return (
    <Button variant="outline" size="sm" disabled={m.isPending} onClick={() => void m.mutate(undefined)}><Mail /> {t("Send the link again")}</Button>
  );
}

function EditDialog({ p, onClose }: { p: PsychologistDetail; onClose: () => void }) {
  const t = useT();
  const clinics = useApiQuery(["clinics", "list"], () => clinicsApi.list());
  const [clinicId, setClinicId] = useState<string>(p.clinic?.id ?? "none");
  const [role, setRole] = useState<ClinicianRole>(p.clinicalRole);
  const [isClinicAdmin, setClinicAdmin] = useState(p.isClinicAdmin);
  const m = useApiMutation(
    () =>
      psychologistsApi.update(p.id, {
        clinicId: clinicId === "none" ? null : clinicId,
        clinicalRole: role,
        isClinicAdmin: clinicId === "none" ? false : isClinicAdmin,
      }),
    { invalidate: ["psychologists", "assignments", "coverage"], successMessage: (result) => roleChangeToast(result, t), onSuccess: onClose },
  );
  // A role that cannot be left while alerts are open: the alerts are listed, each to reassign first.
  const blocked = m.error?.code === "OPEN_ALERTS" ? openAlertsOf(m.error.payload) : null;
  const showBlocked = !!blocked && blocked.total > 0;
  const chooseRole = (value: string) => {
    setRole(value as ClinicianRole);
    m.reset();
  };
  return (
    <FormDialog error={showBlocked ? null : m.error} open onOpenChange={(o) => !o && onClose()} title={t("Edit {name}", { name: fullName(p, t) })} description={t("Clinic and role decide who sees whose on-call rota and which clinical actions are allowed.")} isPending={m.isPending} onSubmit={() => void m.mutate(undefined)}>
      <Field label={t("Clinic")} htmlFor="ps-clinic" hint={t("Cover and on-call rotas are shared inside a clinic.")}>
        <Select value={clinicId} onValueChange={setClinicId}>
          <SelectTrigger id="ps-clinic"><SelectValue placeholder={t("No clinic")} /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t("No clinic")}</SelectItem>
            {clinics.data?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
      <Field
        label={t("Clinical role")}
        htmlFor="ps-role"
        hint={role === "CARE_COORDINATOR" && isClinicalRole(p.clinicalRole) ? t("A care coordinator cannot follow patients or receive alerts. Patients they lead pass to another active clinician; if there is none, administrators are notified.") : undefined}
      >
        <Select value={role} onValueChange={chooseRole}>
          <SelectTrigger id="ps-role"><SelectValue /></SelectTrigger>
          <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{t(CLINICIAN_ROLE_LABELS[r])}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
      <label className="flex items-center gap-2 text-[13px]">
        <input type="checkbox" className="size-4 accent-primary" checked={clinicId !== "none" && isClinicAdmin} disabled={clinicId === "none"} onChange={(e) => setClinicAdmin(e.target.checked)} />
        {t("Clinic lead (can book cover for colleagues in the clinic)")}
      </label>
      {blocked && showBlocked && (
        <div role="alert" className="rounded-lg border border-destructive-border bg-destructive-soft p-3 text-[13px]">
          <p className="font-medium">{t("{count} open alert(s) must be reassigned or resolved first:", { count: blocked.total })}</p>
          <ul className="mt-2 grid gap-1.5">
            {blocked.alerts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-mono text-xs">{a.patientCode}</span>
                <span>{t(ALERT_TYPE_META[a.type as AlertType]?.label ?? humanize(a.type))}</span>
                <RiskBadge level={a.severity as RiskLevel} />
                <span className="text-xs text-muted-foreground">{formatRelative(a.triggeredAt)}</span>
                <Link href={`/admin/clinical-alerts?focus=${a.id}`} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">{t("Open alert")}</Link>
              </li>
            ))}
          </ul>
          {blocked.total > blocked.alerts.length && <p className="mt-2 text-xs text-muted-foreground">{t("and {count} more", { count: blocked.total - blocked.alerts.length })}</p>}
        </div>
      )}
    </FormDialog>
  );
}

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useT();
  const q = useApiQuery(["psychologists", "detail", id], () => psychologistsApi.get(id));
  const [editing, setEditing] = useState(false);
  const [action, setAction] = useState<PsychologistStatus | null>(null);
  const p = q.data;

  const setStatus = useApiMutation((v: { status: PsychologistStatus; reason: string }) => psychologistsApi.setStatus(id, v.status, v.reason), {
    invalidate: ["psychologists", "assignments", "coverage", "system"],
    successMessage: (result) => statusResultMessage(result, t),
  });

  const wait = p?.caseload.oldestRequestWaitingHours ?? null;

  return (
    <>
      <DetailDrawer
        open
        onOpenChange={(o) => !o && onClose()}
        title={p ? fullName(p, t) : t("Clinician")}
        description={p ? `${t(CLINICIAN_ROLE_LABELS[p.clinicalRole])} · ${p.clinic ? p.clinic.name : t("no clinic")}` : undefined}
        badges={p && <><StatusBadge value={p.status} meta={PSYCHOLOGIST_STATUS_META} />{p.isClinicAdmin && <Badge tone="brand">{t("Clinic lead")}</Badge>}{!p.is2FAEnabled && <Badge tone="warning">{t("No 2FA")}</Badge>}</>}
        footer={
          p && (
            <Can permission="psychologists.manage">
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}><Pencil /> {t("Edit")}</Button>
              <ResendLinkButton id={p.id} />
              {p.status === "ACTIVE" && <Button variant="outline" size="sm" onClick={() => setAction("SUSPENDED")}><ShieldAlert /> {t("Suspend")}</Button>}
              {(p.status === "ACTIVE" || p.status === "SUSPENDED") && <Button variant="destructive" size="sm" onClick={() => setAction("DEACTIVATED")}>{t("Deactivate")}</Button>}
              {(p.status === "SUSPENDED" || p.status === "DEACTIVATED") && <Button size="sm" onClick={() => setAction("ACTIVE")}><ShieldCheck /> {t("Reactivate")}</Button>}
              {p.status === "PENDING" && <Button size="sm" asChild><Link href={`/admin/licenses?focus=${p.id}`}><ShieldCheck /> {t("Verify licence")}</Link></Button>}
            </Can>
          )
        }
      >
        {q.error ? (
          <ErrorState error={q.error} onRetry={q.refetch} compact />
        ) : !p ? (
          <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-40" /></div>
        ) : (
          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview">{t("Overview")}</TabsTrigger>
              <TabsTrigger value="patients">{t("Patients")}</TabsTrigger>
              <TabsTrigger value="cover">{t("Cover")}</TabsTrigger>
              <TabsTrigger value="licence">{t("Licence")}</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-5 pt-4">
              <div className="grid grid-cols-2 gap-2.5">
                <Tile label={t("Active patients")} value={p.caseload.active} />
                <Tile label={t("Awaiting their answer")} value={p.caseload.awaitingClinician} tone={p.caseload.awaitingClinician && (wait ?? 0) >= 48 ? "warning" : undefined} hint={wait !== null ? t("oldest {hours}h", { hours: wait }) : undefined} />
                <Tile label={t("Awaiting patient consent")} value={p.caseload.awaitingPatient} />
                <Tile label={t("Declined (30d)")} value={p.caseload.declinedLast30d} />
                <Tile label={t("Open alerts")} value={p.alerts.open} />
                <Tile label={t("Alerts past SLA")} value={p.alerts.overdue} tone={p.alerts.overdue ? "danger" : undefined} />
              </div>
              <DetailSection title={t("Activity · last 30 days")}>
                <DetailRow label={t("Sign-ins")}>{p.activityLast30d.logins}</DetailRow>
                <DetailRow label={t("Patient records opened")}>{p.activityLast30d.patientViews}</DetailRow>
                <DetailRow label={t("Notes written")}>{p.activityLast30d.notes}</DetailRow>
                <DetailRow label={t("Sessions scheduled / completed")}>{p.activityLast30d.sessions}</DetailRow>
                <DetailRow label={t("Alerts handled")}>{p.activityLast30d.alertsHandled}</DetailRow>
                <DetailRow label={t("Access denied")}>{p.activityLast30d.accessDenied ? <span className="text-warning">{p.activityLast30d.accessDenied}</span> : 0}</DetailRow>
              </DetailSection>
              <DetailSection title={t("Account")}>
                <DetailRow label={t("E-mail")}>{p.email}</DetailRow>
                <DetailRow label={t("Phone")}>{p.phoneNumber ?? "—"}</DetailRow>
                <DetailRow label={t("Specialties")}>{p.specialties.length ? p.specialties.join(", ") : "—"}</DetailRow>
                <DetailRow label={t("Last sign-in")}>{p.lastLoginAt ? `${formatDateTime(p.lastLoginAt)} (${formatRelative(p.lastLoginAt)})` : t("Never")}</DetailRow>
                <DetailRow label={t("Two-factor")}>{p.is2FAEnabled ? t("Enabled") : <span className="text-warning">{t("Not enabled")}</span>}</DetailRow>
                <DetailRow label={t("Terms accepted")}>{p.termsAcceptedAt ? `${formatDate(p.termsAcceptedAt)} · v${p.termsVersion ?? "?"}` : t("No")}</DetailRow>
                <DetailRow label={t("Member since")}>{formatDate(p.createdAt)}</DetailRow>
              </DetailSection>
              <p className="text-xs text-muted-foreground">{t("Operational data only. Patient names, journals, notes and alert text stay with the clinician.")}</p>
            </TabsContent>

            <TabsContent value="patients" className="space-y-5 pt-4">
              <DetailSection title={t("Waiting for their answer ({count})", { count: p.pendingRequests.length })}>
                {p.pendingRequests.length === 0 && <DetailRow label={t("None")}>—</DetailRow>}
                {p.pendingRequests.map((r) => (
                  <DetailRow key={r.assignmentId} label={`${r.patientCode} · ${r.nickname}`}>
                    <span className={cn(hoursSince(r.requestedAt) >= 48 && "text-warning")}>{t("asked {when}", { when: formatRelative(r.requestedAt) })}</span>
                  </DetailRow>
                ))}
              </DetailSection>
              {p.status === "DEACTIVATED" && p.caseload.active > 0 && (
                <Link href={TO_REASSIGN_HREF} className="text-[13px] text-primary underline underline-offset-2">
                  {t.n(p.caseload.active, "{count} follow-up still open: see the “{list}” list", "{count} follow-ups still open: see the “{list}” list", { list: t(TO_REASSIGN_LABEL) })}
                </Link>
              )}
              <DetailSection title={t("Active patients ({count})", { count: p.caseload.active })}>
                {p.patients.length === 0 && <DetailRow label={t("None")}>—</DetailRow>}
                {p.patients.map((a) => (
                  <DetailRow key={a.assignmentId} label={`${a.patientCode} · ${a.nickname}`}>
                    {a.isPrimary ? `${t("Primary")} · ` : ""}{t("since {date}", { date: formatDate(a.assignedAt) })}
                  </DetailRow>
                ))}
              </DetailSection>
              <Button variant="outline" size="sm" asChild><Link href={`/admin/assignments?psychologistId=${p.id}`}><UserRoundCheck /> {t("Manage assignments")}</Link></Button>
            </TabsContent>

            <TabsContent value="cover" className="space-y-5 pt-4">
              <DetailSection title={t("Covered by (upcoming absences)")}>
                {p.absences.length === 0 && <DetailRow label={t("No absence booked")}>—</DetailRow>}
                {p.absences.map((a) => (
                  <DetailRow key={a.id} label={`${formatDate(a.startsAt)} → ${formatDate(a.endsAt)}`}>{fullName(a.covering, t)}</DetailRow>
                ))}
              </DetailSection>
              <DetailSection title={t("Covering for others")}>
                {p.coverageShifts.length === 0 && <DetailRow label={t("Nothing booked")}>—</DetailRow>}
                {p.coverageShifts.map((s) => (
                  <DetailRow key={s.id} label={`${formatDate(s.startsAt)} → ${formatDate(s.endsAt)}`}>{s.absent ? fullName(s.absent, t) : t("Clinic on-call")}</DetailRow>
                ))}
              </DetailSection>
              <Button variant="outline" size="sm" asChild><Link href={`/admin/coverage`}><CalendarClock /> {t("Open coverage planner")}</Link></Button>
            </TabsContent>

            <TabsContent value="licence" className="space-y-5 pt-4">
              <DetailSection title={t("Verification")}>
                <DetailRow label={t("Licence number")}>{p.licenseNumber ?? "—"}</DetailRow>
                <DetailRow label={t("Verified")}>{p.verifiedAt ? t("{date} by {email}", { date: formatDate(p.verifiedAt), email: p.verifiedBy?.email ?? "—" }) : t("Not verified")}</DetailRow>
              </DetailSection>
              <DetailSection title={t("History")}>
                {p.licenseVerifications.length === 0 && <DetailRow label={t("No record")}>—</DetailRow>}
                {p.licenseVerifications.map((v) => (
                  <DetailRow key={v.id} label={`${t(humanize(v.authority))} · ${formatDate(v.createdAt)}`}>
                    <StatusBadge value={v.status} meta={LICENSE_STATUS_META} />
                    {v.expiresAt && <span className="ml-2 text-xs text-muted-foreground">{t("expires {date}", { date: formatDate(v.expiresAt) })}</span>}
                    {v.rejectionReason && <span className="mt-1 block text-xs text-destructive">{v.rejectionReason}</span>}
                  </DetailRow>
                ))}
              </DetailSection>
            </TabsContent>
          </Tabs>
        )}
      </DetailDrawer>

      {editing && p && <EditDialog p={p} onClose={() => setEditing(false)} />}
      <ConfirmDialog
        open={!!action}
        onOpenChange={(o) => !o && setAction(null)}
        title={action === "ACTIVE" ? t("Reactivate this clinician?") : action === "SUSPENDED" ? t("Suspend this clinician?") : t("Deactivate this clinician?")}
        description={action && action !== "PENDING" && p ? statusConfirmText(action, fullName(p, t), p.caseload.active, t) : undefined}
        confirmLabel={action === "ACTIVE" ? t("Reactivate") : action === "SUSPENDED" ? t("Suspend") : t("Deactivate")}
        destructive={action !== "ACTIVE"}
        reason={{ label: t("Reason"), placeholder: t("Why?"), maxLength: 300 }}
        isPending={setStatus.isPending}
        onConfirm={async (reason) => !!action && !!(await setStatus.mutate({ status: action, reason }))}
      />
    </>
  );
}

export function PsychologistsView({ focus }: { focus?: string }) {
  const t = useT();
  const [creating, setCreating] = useState(false);
  const list = useListState<DirectoryFilters>({ status: undefined, search: "" }, 20, { id: "psychologists-page", urlKeys: ["status", "search"] });
  const [openId, setOpenId] = useState<string | null>(focus ?? null);
  const q = useApiQuery(["psychologists", "list", list.params], () => psychologistsApi.directory(list.params), { keepPrevious: true });
  const all = useApiQuery(["psychologists", "totals"], () => psychologistsApi.directory({ limit: 100 }));

  const rows = all.data?.data ?? [];
  const waiting = rows.reduce((s, r) => s + r.awaitingClinician, 0);
  const pending = rows.filter((r) => r.status === "PENDING").length;

  const columns: Column<PsychologistDirectoryEntry>[] = [
    {
      id: "name", header: t("Clinician"), hideable: false,
      cell: (p) => (
        <div>
          <p className="font-medium">{fullName(p, t)}</p>
          <p className="text-xs text-muted-foreground">{p.email}</p>
        </div>
      ),
    },
    { id: "role", header: t("Role"), hideBelow: "md", cell: (p) => t(CLINICIAN_ROLE_LABELS[p.clinicalRole] ?? p.clinicalRole) },
    { id: "clinic", header: t("Clinic"), hideBelow: "lg", cell: (p) => p.clinic?.name ?? "—" },
    { id: "status", header: t("Status"), cell: (p) => <StatusBadge value={p.status} meta={PSYCHOLOGIST_STATUS_META} /> },
    { id: "caseload", header: t("Active patients"), align: "right", cell: (p) => formatNumber(p.activeCaseload) },
    {
      id: "awaiting", header: t("Unanswered requests"), align: "right",
      cell: (p) =>
        p.awaitingClinician ? (
          <span className={cn("tabular-nums", hoursSince(p.oldestRequestAt) >= 48 && "font-medium text-warning")} title={p.oldestRequestAt ? t("Oldest asked {when}", { when: formatRelative(p.oldestRequestAt) }) : undefined}>
            {p.awaitingClinician}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    { id: "login", header: t("Last sign-in"), hideBelow: "xl", cell: (p) => (p.lastLoginAt ? formatRelative(p.lastLoginAt) : <span className="text-muted-foreground">{t("Never")}</span>) },
    { id: "2fa", header: "2FA", hideBelow: "xl", cell: (p) => (p.is2FAEnabled ? <ShieldCheck className="size-4 text-success" aria-label={t("Enabled")} /> : <AlertTriangle className="size-4 text-warning" aria-label={t("Not enabled")} />) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Psychologists")}
        description={t("Every clinician on the platform: who they are, how loaded they are, whether they answer. Open one to manage status, clinic and role.")}
        actions={<Can permission="psychologists.manage"><Button size="sm" onClick={() => setCreating(true)}><Plus /> {t("New clinician")}</Button></Can>}
      />
      <StatGrid>
        <StatCard label={t("Clinicians")} icon={UserCog} loading={all.isLoading} error={all.error} onRetry={all.refetch} value={formatNumber(all.data?.total ?? 0)} hint={t("All accounts")} />
        <StatCard label={t("Active")} icon={Users} loading={all.isLoading} error={all.error} onRetry={all.refetch} value={formatNumber(rows.filter((r) => r.status === "ACTIVE").length)} hint={t("Can receive patients")} emphasis="success" />
        <StatCard label={t("Awaiting verification")} icon={ShieldCheck} loading={all.isLoading} error={all.error} onRetry={all.refetch} value={formatNumber(pending)} hint={t("Licence not yet verified")} emphasis={pending ? "warning" : "default"} href="/admin/licenses" />
        <StatCard label={t("Requests unanswered")} icon={Clock} loading={all.isLoading} error={all.error} onRetry={all.refetch} value={formatNumber(waiting)} hint={t("Patients proposed, no reply yet")} emphasis={waiting ? "warning" : "default"} />
      </StatGrid>
      <Card className="overflow-hidden">
        <FilterBar onReset={list.reset} canReset={list.isFiltered}>
          <SearchInput value={list.filters.search ?? ""} onChange={(search) => list.update({ search })} placeholder={t("Search name or e-mail…")} />
          <SelectFilter label={t("Status")} value={list.filters.status} options={optionsFrom(PSYCHOLOGIST_STATUSES, PSYCHOLOGIST_STATUS_META)} onChange={(v) => list.update({ status: v as DirectoryFilters["status"] })} />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={q.data?.data}
          rowKey={(p) => p.id}
          onRowClick={(p) => setOpenId(p.id)}
          isLoading={q.isLoading}
          isFetching={q.isFetching}
          stale={q.isPlaceholder}
          error={q.error}
          onRetry={q.refetch}
          emptyTitle={t("No clinicians found")}
        />
        {q.data && <Pagination page={q.data.page} totalPages={q.data.totalPages} total={q.data.total} limit={q.data.limit} onPageChange={list.setPage} isFetching={q.isFetching} />}
      </Card>
      {openId && <Detail id={openId} onClose={() => setOpenId(null)} />}
      {creating && <CreateClinicianDialog onClose={() => setCreating(false)} />}
    </div>
  );
}
