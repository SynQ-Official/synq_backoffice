"use client";

import type { T } from "@/i18n/translate";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, CircleSlash, Hand, Siren, TriangleAlert, Undo2, UserRoundPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Column } from "@/components/admin/shared/data-table";
import { ConfirmDialog } from "@/components/admin/shared/confirm-dialog";
import { CopyableId, CrisisWordsRow, DetailDrawer, DetailRow, DetailSection, PrivacyNote } from "@/components/admin/shared/detail";
import { Field, FormDialog } from "@/components/admin/shared/form-dialog";
import { Can } from "@/components/admin/shared/permission";
import { ErrorState, LoadingBlock } from "@/components/admin/shared/states";
import { RiskBadge, SlaBadge, StatusBadge } from "@/components/admin/shared/status-badge";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { crisisApi } from "@/lib/api/clinical";
import { escalationToast, routingWarning } from "@/lib/crisis-routing";
import { ALERT_STATUS_META, CRISIS_STATUS_META, TRIGGER_META } from "@/lib/constants/status";
import { formatDateTime, formatDeadline, formatNumber, humanize, patientRef } from "@/lib/formatters";
import type { AlertStatus, CrisisEvent, CrisisStatus } from "@/types/admin";
import type { ApiError } from "@/lib/api/client";
import { useT } from "@/i18n/I18nProvider";

const NOTE_MAX = 500;
const REASON_MAX = 300;

/** Statuses from which no further workflow transition is possible. */
const CLOSED: CrisisStatus[] = ["RESOLVED", "FALSE_ALERT"];

/** The admin who took the crisis, else the clinician who did. */
function handlerOf(c: CrisisEvent, t: T): string {
  const psy = c.handledByPsychologist;
  return c.handledBy?.email ?? (psy ? t("{name} (clinician)", { name: `${psy.firstName} ${psy.lastName}` }) : t("Unassigned"));
}

export function crisisColumns(t: T, { withPatient = true }: { withPatient?: boolean } = {}): Column<CrisisEvent>[] {
  const cols: Column<CrisisEvent>[] = [
    {
      id: "detected",
      header: t("Detected"),
      hideable: false,
      cell: (c) => (
        <div>
          <p className="font-medium">{formatDateTime(c.createdAt)}</p>
          <p className="text-xs text-muted-foreground">{c.updatedAt !== c.createdAt ? t("Updated {date}", { date: formatDateTime(c.updatedAt) }) : t(TRIGGER_META[c.triggerType]?.label ?? humanize(c.triggerType))}</p>
        </div>
      ),
    },
  ];
  if (withPatient) {
    cols.push({
      id: "patient",
      header: t("Patient"),
      cell: (c) => <span className="font-medium tabular-nums">{patientRef(c.user?.patientNumber)}</span>,
    });
  }
  cols.push(
    { id: "severity", header: t("Severity"), cell: (c) => <RiskBadge level={c.detectedRiskLevel} /> },
    { id: "status", header: t("Status"), cell: (c) => <StatusBadge value={c.status} meta={CRISIS_STATUS_META} /> },
    { id: "trigger", header: t("Trigger"), hideBelow: "lg", cell: (c) => <StatusBadge value={c.triggerType} meta={TRIGGER_META} /> },
    { id: "sla", header: "SLA", hideBelow: "sm", cell: (c) => <SlaBadge breached={c.slaBreached} deadlineLabel={formatDeadline(c.slaDeadline)?.label} /> },
    {
      id: "owner",
      header: t("Owner"),
      hideBelow: "xl",
      cell: (c) => <span className="truncate text-muted-foreground">{handlerOf(c, t)}</span>,
    },
  );
  return cols;
}

/** Free-text justification dialog shared by resolve and escalate. */
function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  placeholder,
  maxLength,
  submitLabel,
  isPending,
  error,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  label: string;
  placeholder: string;
  maxLength: number;
  submitLabel: string;
  isPending: boolean;
  error?: ApiError | null;
  onSubmit: (value: string) => Promise<boolean | void> | boolean | void;
}) {
  const t = useT();
  const [value, setValue] = useState("");
  const tooLong = value.length > maxLength;
  const trimmed = value.trim();

  return (
    <FormDialog
      error={error}
      open={open}
      onOpenChange={(next) => {
        if (!next) setValue("");
        onOpenChange(next);
      }}
      title={title}
      description={description}
      submitLabel={submitLabel}
      isPending={isPending}
      canSubmit={trimmed.length > 0 && !tooLong}
      onSubmit={async () => {
        const ok = await onSubmit(trimmed);
        if (ok !== false) setValue("");
      }}
    >
      <Field
        label={label}
        htmlFor="crisis-reason"
        hint={t("Required · recorded in the audit log · {length}/{max}", { length: value.length, max: maxLength })}
        error={tooLong ? t("Maximum {max} characters.", { max: maxLength }) : null}
      >
        <Textarea
          id="crisis-reason"
          rows={4}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          aria-invalid={tooLong || undefined}
        />
      </Field>
    </FormDialog>
  );
}

export function CrisisDrawer({ crisisId, onClose }: { crisisId: string | null; onClose: () => void }) {
  const t = useT();
  const q = useApiQuery(crisisId ? ["crisis-events", "detail", crisisId] : null, () => crisisApi.get(crisisId!));
  const [dialog, setDialog] = useState<"resolve" | "escalate" | "false" | null>(null);

  const take = useApiMutation(() => crisisApi.take(crisisId!), {
    invalidate: ["crisis-events", "dashboard", "clinical-alerts"],
    successMessage: t("Crisis taken — you are now the handler"),
    onSuccess: () => setDialog(null),
  });
  const resolve = useApiMutation((note: string) => crisisApi.resolve(crisisId!, note), {
    invalidate: ["crisis-events", "dashboard"],
    successMessage: t("Crisis resolved"),
  });
  const falseAlert = useApiMutation(() => crisisApi.falseAlert(crisisId!), {
    invalidate: ["crisis-events", "dashboard", "analytics"],
    successMessage: t("Marked as a false alert"),
  });
  const escalate = useApiMutation((reason: string) => crisisApi.escalate(crisisId!, reason), {
    invalidate: ["crisis-events", "dashboard", "clinical-alerts"],
    successMessage: (r) => escalationToast(r.routing, t),
  });

  const c = q.data;
  const warning = routingWarning(c, t);
  const deadline = formatDeadline(c?.slaDeadline);
  const isClosed = !!c && CLOSED.includes(c.status);

  return (
    <>
      <DetailDrawer
        open={!!crisisId}
        onOpenChange={(open) => !open && onClose()}
        title={t("Crisis event")}
        description={c ? t("{trigger} trigger · detected {date}", { trigger: t(TRIGGER_META[c.triggerType]?.label ?? humanize(c.triggerType)), date: formatDateTime(c.createdAt) }) : t("Loading…")}
        badges={
          c && (
            <>
              <RiskBadge level={c.detectedRiskLevel} />
              <StatusBadge value={c.status} meta={CRISIS_STATUS_META} />
              <SlaBadge breached={c.slaBreached} deadlineLabel={deadline?.label} />
            </>
          )
        }
        footer={
          c && (
            <Can permission="crisis.manage">
              {warning && (
                <div role="alert" className="flex w-full items-start gap-2 rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-xs text-warning">
                  <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                  <span>{warning}</span>
                </div>
              )}
              <div className="flex w-full flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => take.mutate(undefined)} loading={take.isPending} disabled={c.status !== "PENDING"}>
                  <Hand /> {t("Take in progress")}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setDialog("resolve")} disabled={isClosed}>
                  <CheckCircle2 /> {t("Resolve")}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setDialog("escalate")} disabled={isClosed}>
                  <Undo2 /> {t("Escalate")}
                </Button>
                {c.user && !c.clinicalAlert?.routedToId && (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/admin/assignments?assign=${c.user.id}`}>
                      <UserRoundPlus /> {t("Propose an assignment")}
                    </Link>
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="text-muted-foreground"
                  onClick={() => setDialog("false")}
                  disabled={isClosed}
                >
                  <CircleSlash /> {t("False alert")}
                </Button>
              </div>
            </Can>
          )
        }
      >
        {q.error ? (
          <ErrorState error={q.error} onRetry={q.refetch} compact />
        ) : !c ? (
          <LoadingBlock rows={6} />
        ) : (
          <>
            <DetailSection title={t("Detection")}>
              <DetailRow label={t("Identifier")}>
                <CopyableId value={c.id} display={c.id.slice(0, 13)} />
              </DetailRow>
              <DetailRow label={t("Severity")}>
                <RiskBadge level={c.detectedRiskLevel} />
              </DetailRow>
              <DetailRow label={t("Trigger")}>
                <StatusBadge value={c.triggerType} meta={TRIGGER_META} />
              </DetailRow>
              <DetailRow label={t("NLP score")}>{c.nlpScore === null ? "—" : formatNumber(c.nlpScore, 2)}</DetailRow>
              <CrisisWordsRow words={c.flaggedWords} />
              <DetailRow label={t("Detected")}>{formatDateTime(c.createdAt)}</DetailRow>
            </DetailSection>

            <DetailSection title={t("Handling")}>
              <DetailRow label={t("Status")}>
                <StatusBadge value={c.status} meta={CRISIS_STATUS_META} />
              </DetailRow>
              <DetailRow label={t("Patient")}>
                {c.user ? (
                  <Link href={`/admin/users/${c.user.id}`} className="text-primary hover:underline">
                    {patientRef(c.user.patientNumber)}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">{t("Anonymous session")}</span>
                )}
              </DetailRow>
              <DetailRow label={t("Handler")}>{handlerOf(c, t)}</DetailRow>
              <DetailRow label={t("Taken")}>{c.handledAt ? formatDateTime(c.handledAt) : t("Not taken")}</DetailRow>
              <DetailRow label={t("Escalated")}>{c.escalatedAt ? formatDateTime(c.escalatedAt) : t("Not escalated")}</DetailRow>
              <DetailRow label={t("SLA deadline")}>
                {c.slaDeadline ? (
                  <span className={deadline?.overdue ? "text-destructive" : undefined}>
                    {formatDateTime(c.slaDeadline)} · {deadline?.label}
                  </span>
                ) : (
                  "—"
                )}
              </DetailRow>
            </DetailSection>

            <DetailSection title={t("Linked records")}>
              <DetailRow label={t("Session")}>
                {c.session ? (
                  <span className="flex flex-col items-end gap-0.5">
                    <span className="text-[13px]">{formatDateTime(c.session.startTime)}</span>
                    <span className="text-xs text-muted-foreground">
                      {c.session.wpmAvg === null ? t("No telemetry") : t("{count} wpm", { count: formatNumber(c.session.wpmAvg, 1) })}
                    </span>
                  </span>
                ) : (
                  "—"
                )}
              </DetailRow>
              <DetailRow label={t("Clinical alert")}>
                {c.clinicalAlert ? (
                  <Link href={`/admin/clinical-alerts?focus=${c.clinicalAlert.id}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                    {t(ALERT_STATUS_META[c.clinicalAlert.status as AlertStatus]?.label ?? humanize(c.clinicalAlert.status))}
                    <ArrowUpRight className="size-3" />
                  </Link>
                ) : (
                  <span className="text-muted-foreground">{t("None")}</span>
                )}
              </DetailRow>
            </DetailSection>

            {c.detectedRiskLevel === "CRITICAL" && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive-border bg-destructive-soft px-3 py-2.5 text-xs text-destructive">
                <Siren className="mt-px size-3.5 shrink-0" aria-hidden />
                <span>
                  {c.slaBreached
                    ? t("Critical severity. The {deadline} has been breached.", { deadline: formatDeadline(c.slaDeadline)?.label ?? t("SLA deadline") })
                    : t("Critical severity. The {deadline} is still running.", { deadline: formatDeadline(c.slaDeadline)?.label ?? t("SLA deadline") })}
                </span>
              </div>
            )}

            <PrivacyNote>
              {t("The patient message, trigger payload and resolution note are never returned by the admin API and are therefore not shown here.")}
            </PrivacyNote>
          </>
        )}
      </DetailDrawer>

      <ReasonDialog
        open={dialog === "resolve"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={t("Resolve this crisis")}
        description={t("Closes the event as handled. The note is kept for the audit trail and is not exposed to the patient.")}
        label={t("Resolution note")}
        placeholder={t("e.g. Spoke with the patient, grounding exercise completed")}
        maxLength={NOTE_MAX}
        submitLabel={t("Resolve crisis")}
        isPending={resolve.isPending}
        error={resolve.error}
        onSubmit={async (note) => !!(await resolve.mutate(note))}
      />
      <ReasonDialog
        open={dialog === "escalate"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={t("Escalate this crisis")}
        description={t("Routes a clinical alert to the on-call psychologist. Sessions without an identified patient cannot be routed.")}
        label={t("Escalation reason")}
        placeholder={t("e.g. Patient mentions a plan to self-harm, needs psychiatrist review")}
        maxLength={REASON_MAX}
        submitLabel={t("Escalate")}
        isPending={escalate.isPending}
        error={escalate.error}
        onSubmit={async (reason) => !!(await escalate.mutate(reason))}
      />
      <ConfirmDialog
        open={dialog === "false"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={t("Mark as a false alert?")}
        description={t("Closes the event without handling it and feeds the false-positive rate used by the analytics module.")}
        confirmLabel={t("Mark false alert")}
        reason={{ label: t("Reason"), placeholder: t("Why was this a false alert?"), maxLength: REASON_MAX, required: false }}
        isPending={falseAlert.isPending}
        onConfirm={async () => !!(await falseAlert.mutate(undefined))}
      />
    </>
  );
}
