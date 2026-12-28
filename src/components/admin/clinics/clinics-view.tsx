"use client";

import { useT } from "@/i18n/I18nProvider";
import { useState } from "react";
import { Building2, Clock, Globe2, PencilLine, Phone, Plus, ShieldAlert, ShieldCheck, Stethoscope, Trash2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/admin/shared/confirm-dialog";
import { CopyableId } from "@/components/admin/shared/detail";
import { Field, FormDialog } from "@/components/admin/shared/form-dialog";
import { PageHeader } from "@/components/admin/shared/page-header";
import { Can } from "@/components/admin/shared/permission";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/admin/shared/states";
import { BooleanBadge, StatusBadge } from "@/components/admin/shared/status-badge";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { clinicsApi } from "@/lib/api/operations";
import { CLINICIAN_ROLE_LABELS, PSYCHOLOGIST_STATUS_META } from "@/lib/constants/status";
import { formatDate, formatNumber } from "@/lib/formatters";
import type { Clinic, ClinicInput, ClinicianRole } from "@/types/admin";
import { clinicPayload } from "@/lib/clinic-form";
import { checkPhone } from "@/lib/phone";
import { errorFor, fieldMessage } from "@/lib/field-errors";

const NAME_MAX = 80;
const COUNTRY_MAX = 56;
const TIMEZONE_MAX = 64;
const PHONE_MAX = 32;

interface Draft {
  name: string;
  country: string;
  timezone: string;
  emergencyNumber: string;
  crisisResponseMinutes: string;
  alertResponseHours: string;
  reviewResponseHours: string;
}

const EMPTY: Draft = { name: "", country: "TN", timezone: "Africa/Tunis", emergencyNumber: "", crisisResponseMinutes: "", alertResponseHours: "", reviewResponseHours: "" };

function ClinicFormDialog({
  clinic,
  open,
  onOpenChange,
}: {
  clinic?: Clinic;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const editing = !!clinic;
  // An existing number is never changed, and a foreign clinic gets none: the API refuses both.
  const numberLocked = !!clinic && (!!clinic.emergencyNumber || clinic.country !== "TN");
  // Mounted with a key per clinic so the draft always starts from the right record.
  const [draft, setDraft] = useState<Draft>(() =>
    clinic
      ? {
          name: clinic.name,
          country: clinic.country,
          timezone: clinic.timezone,
          emergencyNumber: clinic.emergencyNumber ?? "",
          crisisResponseMinutes: clinic.crisisResponseMinutes?.toString() ?? "",
          alertResponseHours: clinic.alertResponseHours?.toString() ?? "",
          reviewResponseHours: clinic.reviewResponseHours?.toString() ?? "",
        }
      : EMPTY,
  );

  const mutation = useApiMutation(
    (input: ClinicInput) => (clinic ? clinicsApi.update(clinic.id, input) : clinicsApi.create(input)),
    {
      invalidate: ["clinics", "clinical-alerts"],
      successMessage: editing ? t("Clinic updated") : t("Clinic created"),
      onSuccess: () => onOpenChange(false),
    },
  );

  // Editing a field clears the last refusal: the API's reason was about the value that was sent.
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    mutation.reset();
    setDraft((d) => ({ ...d, [key]: value }));
  };

  // What the API refused, by field (shown until the field is edited), under what is checked here.
  const refused = (field: string) => {
    const e = errorFor(mutation.error?.fieldErrors ?? [], field);
    return e ? fieldMessage(e.code, t) : null;
  };
  const nameError =
    draft.name.trim().length === 0 ? t("Name is required.") : draft.name.trim().length > NAME_MAX ? t("Maximum {max} characters.", { max: NAME_MAX }) : refused("name");
  const countryError =
    draft.country.trim().length === 0 ? t("Country is required.") : draft.country.trim().length > COUNTRY_MAX ? t("Maximum {max} characters.", { max: COUNTRY_MAX }) : refused("country");
  const timezoneError =
    editing && draft.timezone.trim().length === 0
      ? t("Timezone is required.")
      : draft.timezone.trim().length > TIMEZONE_MAX
        ? t("Maximum {max} characters.", { max: TIMEZONE_MAX })
        : refused("timezone");
  // An emergency number is a real number (international form) or a short code such as 999; the API stores it normalised.
  const phone = !numberLocked && draft.emergencyNumber.trim() ? checkPhone(draft.emergencyNumber, "emergency") : null;
  const phoneError = phone && !phone.ok ? fieldMessage(phone.code, t) : refused("emergencyNumber");
  const payload = clinicPayload({ ...draft, emergencyNumber: phone?.ok ? phone.phone : "" }, editing, t);
  // A delay the form cannot read is named in the payload's own message; the API's refusal is shown on its field.
  const delayError = (field: "crisisResponseMinutes" | "alertResponseHours" | "reviewResponseHours") =>(!payload.ok && payload.field === field ? payload.message : refused(field));
  const valid = !nameError && !countryError && !timezoneError && !phoneError && payload.ok;

  const submit = () => {
    if (!payload.ok) return;
    // Editing sends an emptied emergency number as null (cleared); creating leaves it out.
    const input: ClinicInput = payload.input;
    void mutation.mutate(input);
  };

  return (
    <FormDialog error={mutation.error}
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? t("Edit {name}", { name: clinic.name }) : t("New clinic")}
      description={t("The emergency number is surfaced to clinicians handling a crisis routed to this clinic.")}
      submitLabel={editing ? t("Save changes") : t("Create clinic")}
      isPending={mutation.isPending}
      canSubmit={valid}
      onSubmit={submit}
    >
      <Field label={t("Name")} htmlFor="clinic-name" error={nameError}>
        <Input id="clinic-name" value={draft.name} maxLength={NAME_MAX} onChange={(e) => set("name", e.target.value)} placeholder={t("e.g. Abu Dhabi Central Clinic")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Country")} htmlFor="clinic-country" error={countryError}>
          <Input id="clinic-country" value={draft.country === "TN" ? t("Tunisia (TN)") : draft.country} readOnly />
        </Field>
        <Field label={t("Timezone")} htmlFor="clinic-timezone" error={timezoneError} hint={editing ? t("IANA name, e.g. Asia/Dubai") : t("IANA name, e.g. Asia/Dubai. Empty = UTC")}>
          <Input id="clinic-timezone" value={draft.timezone} maxLength={TIMEZONE_MAX} onChange={(e) => set("timezone", e.target.value)} />
        </Field>
      </div>
      <Field label={t("Emergency number")} htmlFor="clinic-emergency" error={phoneError} hint={t("Optional. International format (+971…) or a short code (999).")}>
        <Input id="clinic-emergency" value={draft.emergencyNumber} maxLength={PHONE_MAX} readOnly={numberLocked} onChange={(e) => set("emergencyNumber", e.target.value)} placeholder={t("e.g. +971 50 123 4567, or a short code like 999")} />
      </Field>
      <div className="space-y-3 rounded-lg border border-border/60 p-3">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-medium">{t("Response delays")}</span>
          <Badge tone="warning">{t("Not validated")}</Badge>
        </div>
        <p className="text-xs text-muted-foreground">{t("Empty = the technical default (15 min for a crisis, 24 h for a text to review, 72 h for other alerts). These delays are not clinical rules.")}</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t("Crisis response (minutes)")} htmlFor="clinic-crisis-minutes" error={delayError("crisisResponseMinutes")}>
            <Input id="clinic-crisis-minutes" inputMode="numeric" value={draft.crisisResponseMinutes} placeholder="15" onChange={(e) => set("crisisResponseMinutes", e.target.value)} />
          </Field>
          <Field label={t("Text to review (hours)")} htmlFor="clinic-review-hours" error={delayError("reviewResponseHours")}>
            <Input id="clinic-review-hours" inputMode="numeric" value={draft.reviewResponseHours} placeholder="24" onChange={(e) => set("reviewResponseHours", e.target.value)} />
          </Field>
          <Field label={t("Other alerts (hours)")} htmlFor="clinic-alert-hours" error={delayError("alertResponseHours")}>
            <Input id="clinic-alert-hours" inputMode="numeric" value={draft.alertResponseHours} placeholder="72" onChange={(e) => set("alertResponseHours", e.target.value)} />
          </Field>
        </div>
      </div>
    </FormDialog>
  );
}

function MemberRow({ member }: { member: Clinic["members"][number] }) {
  const t = useT();
  return (
    <li className="flex items-center justify-between gap-3 px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-[13px] font-medium">
          {[member.firstName, member.lastName].filter(Boolean).join(" ") || t("Unnamed clinician")}
        </p>
        <p className="truncate text-xs text-muted-foreground">{t(CLINICIAN_ROLE_LABELS[member.clinicalRole as ClinicianRole] ?? member.clinicalRole)}</p>
      </div>
      <StatusBadge value={member.status} meta={PSYCHOLOGIST_STATUS_META} />
    </li>
  );
}

export function ClinicsView() {
  const t = useT();
  const [editing, setEditing] = useState<Clinic | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Clinic | null>(null);
  const [changingStatus, setChangingStatus] = useState<Clinic | null>(null);
  const q = useApiQuery(["clinics", "list"], clinicsApi.list);
  const remove = useApiMutation((id: string) => clinicsApi.remove(id), {
    invalidate: ["clinics", "clinical-alerts"],
    successMessage: t("Clinic removed"),
  });
  const setStatus = useApiMutation((v: { id: string; isActive: boolean; reason: string }) => clinicsApi.setStatus(v.id, v.isActive, v.reason), {
    invalidate: ["clinics", "clinical-alerts", "psychologists"],
    successMessage: (clinic) => (clinic.isActive ? t("Clinic reopened") : t("Clinic suspended")),
  });

  const clinics = q.data;
  const totalMembers = clinics?.reduce((sum, c) => sum + c.members.length, 0) ?? 0;
  const activeClinics = clinics?.filter((c) => c.isActive).length ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Clinics")}
        description={t("Clinical sites and the clinicians attached to them. Crisis and alert routing is scoped to these clinics.")}
        actions={
          <Can permission="clinics.manage">
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> {t("New clinic")}
            </Button>
          </Can>
        }
      />

      {q.error ? (
        <Card>
          <ErrorState error={q.error} onRetry={q.refetch} />
        </Card>
      ) : !clinics ? (
        <PageSkeleton />
      ) : clinics.length === 0 ? (
        <Card>
          <EmptyState
            icon={Building2}
            title={t("No clinics registered")}
            description={t("Create the first clinic so crisis events and clinical alerts can be routed to a care team.")}
            action={
              <Can permission="clinics.manage">
                <Button size="sm" onClick={() => setCreating(true)}>
                  <Plus /> {t("New clinic")}
                </Button>
              </Can>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card className="flex items-center gap-3 p-4">
              <span className="grid size-9 place-items-center rounded-lg bg-primary-soft text-primary">
                <Building2 className="size-4" aria-hidden />
              </span>
              <div>
                <p className="text-[13px] text-muted-foreground">{t("Clinics")}</p>
                <p className="text-xl font-semibold tabular-nums">{formatNumber(clinics.length)}</p>
              </div>
            </Card>
            <Card className="flex items-center gap-3 p-4">
              <span className="grid size-9 place-items-center rounded-lg bg-success-soft text-success">
                <Stethoscope className="size-4" aria-hidden />
              </span>
              <div>
                <p className="text-[13px] text-muted-foreground">{t("Active clinics")}</p>
                <p className="text-xl font-semibold tabular-nums">{formatNumber(activeClinics)}</p>
              </div>
            </Card>
            <Card className="flex items-center gap-3 p-4">
              <span className="grid size-9 place-items-center rounded-lg bg-info-soft text-info">
                <Users className="size-4" aria-hidden />
              </span>
              <div>
                <p className="text-[13px] text-muted-foreground">{t("Clinicians")}</p>
                <p className="text-xl font-semibold tabular-nums">{formatNumber(totalMembers)}</p>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {clinics.map((clinic) => (
              <Card key={clinic.id} className={`flex flex-col gap-4 p-5 ${clinic.isActive ? "" : "opacity-70"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-[15px] font-semibold tracking-tight">{clinic.name}</h3>
                      <BooleanBadge value={clinic.isActive} trueLabel={t("Active")} falseLabel={t("Suspended")} />
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Globe2 className="size-3" aria-hidden />
                        {clinic.country}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" aria-hidden />
                        {clinic.timezone}
                      </span>
                      {clinic.emergencyNumber && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="size-3" aria-hidden />
                          {clinic.emergencyNumber}
                        </span>
                      )}
                    </p>
                  </div>
                  <Can permission="clinics.manage">
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => setChangingStatus(clinic)}>
                        {clinic.isActive ? <><ShieldAlert /> {t("Suspend")}</> : <><ShieldCheck /> {t("Reopen")}</>}
                      </Button>
                      <Button variant="outline" size="icon-sm" aria-label={t("Edit {name}", { name: clinic.name })} onClick={() => setEditing(clinic)}>
                        <PencilLine />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label={t("Remove {name}", { name: clinic.name })}
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleting(clinic)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </Can>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-subtle-foreground">
                      {t("Care team · {count}", { count: clinic.members.length })}
                    </p>
                    <CopyableId value={clinic.id} display={clinic.id.slice(0, 8)} />
                  </div>
                  {clinic.members.length === 0 ? (
                    <p className="rounded-lg border px-3.5 py-3 text-[13px] text-muted-foreground">
                      {t("No clinician attached to this clinic yet.")}
                    </p>
                  ) : (
                    <ul className="divide-y rounded-lg border">
                      {clinic.members.map((member) => (
                        <MemberRow key={member.id} member={member} />
                      ))}
                    </ul>
                  )}
                </div>

                <p className="mt-auto text-xs text-subtle-foreground">{t("Created {date}", { date: formatDate(clinic.createdAt) })}</p>
              </Card>
            ))}
          </div>
        </>
      )}

      {creating && <ClinicFormDialog key="new" open onOpenChange={(o) => !o && setCreating(false)} />}
      {editing && <ClinicFormDialog key={editing.id} clinic={editing} open onOpenChange={(o) => !o && setEditing(null)} />}
      <ConfirmDialog
        open={!!changingStatus}
        onOpenChange={(o) => !o && setChangingStatus(null)}
        title={changingStatus?.isActive ? t("Suspend {name}?", { name: changingStatus.name }) : t("Reopen {name}?", { name: changingStatus?.name ?? t("this clinic") })}
        description={
          changingStatus?.isActive
            ? t("No new clinician or patient can join this clinic while it is suspended. Current follow-ups, alerts and SOS continue.")
            : t("Clinicians can be activated and patients can join this clinic again.")
        }
        confirmLabel={changingStatus?.isActive ? t("Suspend clinic") : t("Reopen clinic")}
        destructive={!!changingStatus?.isActive}
        reason={{ label: t("Reason"), placeholder: t("Why is this clinic changing status?"), maxLength: 300 }}
        isPending={setStatus.isPending}
        onConfirm={async (reason) => !!changingStatus && !!(await setStatus.mutate({ id: changingStatus.id, isActive: !changingStatus.isActive, reason }))}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t("Remove {name}?", { name: deleting?.name ?? t("this clinic") })}
        description={t("The clinic is removed from the admin console. Its clinicians and existing alert history are not modified. Alerts already routed there stay routed.")}
        confirmLabel={t("Remove clinic")}
        destructive
        reason={{ label: t("Reason"), placeholder: t("Why is this clinic being removed?"), maxLength: 300, required: false }}
        isPending={remove.isPending}
        onConfirm={async () => {
          if (!deleting) return false;
          return !!(await remove.mutate(deleting.id));
        }}
      />
    </div>
  );
}
