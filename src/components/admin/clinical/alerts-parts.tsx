"use client";

import type { T } from "@/i18n/translate";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Route, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ClinicianPicker } from "@/components/admin/shared/clinician-picker";
import type { Column } from "@/components/admin/shared/data-table";
import { CopyableId, CrisisWordsRow, DetailDrawer, DetailRow, DetailSection, PrivacyNote } from "@/components/admin/shared/detail";
import { Field, FormDialog } from "@/components/admin/shared/form-dialog";
import { Can } from "@/components/admin/shared/permission";
import { RiskBadge, SlaBadge, StatusBadge } from "@/components/admin/shared/status-badge";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { alertsApi } from "@/lib/api/clinical";
import { canDismissAlert } from "@/lib/clinical-alert-actions";
import { ALERT_RESOLUTION_META, ALERT_STATUS_META, ALERT_TYPE_META, PSYCHOLOGIST_STATUS_META } from "@/lib/constants/status";
import { formatDateTime, formatDeadline, humanize } from "@/lib/formatters";
import type { ClinicalAlert } from "@/types/admin";
import { useT } from "@/i18n/I18nProvider";

const REASON_MAX = 300;

export function clinicianName(alert: ClinicalAlert, t: T): string {
  const r = alert.routedTo;
  if (!r) return t("Unrouted");
  return [r.firstName, r.lastName].filter(Boolean).join(" ") || t("Unrouted");
}

export function alertColumns(t: T): Column<ClinicalAlert>[] {
  return [
    {
      id: "alert",
      header: t("Alert"),
      hideable: false,
      cell: (a) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{a.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {a.patientRef} · {t(ALERT_TYPE_META[a.type]?.label ?? humanize(a.type))}
          </p>
        </div>
      ),
    },
    { id: "type", header: t("Type"), hideBelow: "lg", cell: (a) => <StatusBadge value={a.type} meta={ALERT_TYPE_META} /> },
    { id: "severity", header: t("Severity"), cell: (a) => <RiskBadge level={a.severity} /> },
    { id: "status", header: t("Status"), cell: (a) => <StatusBadge value={a.status} meta={ALERT_STATUS_META} /> },
    {
      id: "routed",
      header: t("Routed to"),
      hideBelow: "md",
      cell: (a) => (
        <span className={a.routedTo ? "truncate text-muted-foreground" : "font-medium text-warning"}>{clinicianName(a, t)}</span>
      ),
    },
    {
      id: "sla",
      header: "SLA",
      hideBelow: "sm",
      cell: (a) => <SlaBadge breached={a.slaBreached} deadlineLabel={formatDeadline(a.slaDeadline)?.label} />,
    },
    {
      id: "escalation",
      header: t("Level"),
      hideBelow: "xl",
      align: "right",
      cell: (a) => <span className="tabular-nums text-muted-foreground">L{a.escalationLevel}</span>,
    },
    {
      id: "triggered",
      header: t("Triggered"),
      cell: (a) => (
        <div>
          <p className="text-[13px]">{formatDateTime(a.triggeredAt)}</p>
          {a.escalatedAt && <p className="text-xs text-serious">{t("Escalated {date}", { date: formatDateTime(a.escalatedAt) })}</p>}
        </div>
      ),
    },
  ];
}

/** Reassigns an alert to another active clinician chosen from the roster (the previous assignee is left out of the list). */
function RerouteDialog({ alert, open, onOpenChange }: { alert: ClinicalAlert; open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useT();
  const [psychologistId, setPsychologistId] = useState("");
  const [reason, setReason] = useState("");
  const mutation = useApiMutation((input: { psychologistId: string; reason: string }) => alertsApi.reroute(alert.id, input), {
    invalidate: ["clinical-alerts", "crisis-events", "dashboard"],
    successMessage: t("Alert rerouted"),
  });
  const reasonError = reason.trim().length === 0 ? "A reason is required." : null;
  const valid = psychologistId.length > 0 && !reasonError && reason.length <= REASON_MAX;

  return (
    <FormDialog error={mutation.error}
      open={open}
      onOpenChange={onOpenChange}
      title={t("Reroute this alert")}
      description={
        alert.routedTo
          ? t("Currently routed to {name}. The previous assignee stops receiving the alert.", { name: clinicianName(alert, t) })
          : t("This alert has no assignee. Assigning it starts the SLA clock for the new clinician.")
      }
      submitLabel={t("Reroute")}
      isPending={mutation.isPending}
      canSubmit={valid}
      onSubmit={async () => {
        const ok = await mutation.mutate({ psychologistId: psychologistId.trim(), reason: reason.trim() });
        if (ok) {
          setPsychologistId("");
          setReason("");
          onOpenChange(false);
        }
      }}
    >
      <Field label={t("Clinician")} htmlFor="reroute-psychologist" hint={t("Only active clinicians are listed; care coordinators are not. Someone who is away is flagged once chosen.")}>
        <ClinicianPicker id="reroute-psychologist" value={psychologistId} onChange={setPsychologistId} exclude={alert.routedToId ? [alert.routedToId] : []} />
      </Field>
      <Field
        label={t("Reason")}
        htmlFor="reroute-reason"
        hint={t("Required · recorded in the audit log · {length}/{max}", { length: reason.length, max: REASON_MAX })}
        error={reason.length > 0 ? reasonError : null}
      >
        <Textarea
          id="reroute-reason"
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t("e.g. Original assignee is off duty until Monday")}
        />
      </Field>
    </FormDialog>
  );
}

/** Closes an alert that waits for a clinician and has no crisis attached (the backend's D-G2 dismissal), with a reason. */
function DismissDialog({ alert, open, onOpenChange }: { alert: ClinicalAlert; open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useT();
  const [reason, setReason] = useState("");
  const mutation = useApiMutation((input: string) => alertsApi.dismiss(alert.id, input), {
    invalidate: ["clinical-alerts", "crisis-events", "dashboard"],
    successMessage: t("Alert dismissed"),
  });
  const reasonError = reason.trim().length === 0 ? "A reason is required." : null;
  const valid = !reasonError && reason.length <= REASON_MAX;

  return (
    <FormDialog error={mutation.error}
      open={open}
      onOpenChange={onOpenChange}
      title={t("Dismiss this alert")}
      description={t("The alert is closed and no clinician is notified. Use it for an alert that does not need a clinician's action.")}
      submitLabel={t("Dismiss alert")}
      isPending={mutation.isPending}
      canSubmit={valid}
      onSubmit={async () => {
        const ok = await mutation.mutate(reason.trim());
        if (ok) {
          setReason("");
          onOpenChange(false);
        }
      }}
    >
      <Field
        label={t("Reason")}
        htmlFor="dismiss-reason"
        hint={t("Required · recorded in the audit log · {length}/{max}", { length: reason.length, max: REASON_MAX })}
        error={reason.length > 0 ? reasonError : null}
      >
        <Textarea id="dismiss-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("e.g. Duplicate of an alert already handled")} />
      </Field>
    </FormDialog>
  );
}

/** Detail for an alert. The list endpoint already returns the full record, so no extra request is needed. */
export function AlertDrawer({ alert, onClose }: { alert: ClinicalAlert | null; onClose: () => void }) {
  const t = useT();
  const [reroute, setReroute] = useState(false);
  const [dismiss, setDismiss] = useState(false);
  const deadline = formatDeadline(alert?.slaDeadline);

  return (
    <>
      <DetailDrawer
        open={!!alert}
        onOpenChange={(open) => !open && onClose()}
        title={alert?.title ?? t("Clinical alert")}
        description={alert ? t("{patient} · triggered {date}", { patient: alert.patientRef, date: formatDateTime(alert.triggeredAt) }) : ""}
        badges={
          alert && (
            <>
              <StatusBadge value={alert.type} meta={ALERT_TYPE_META} />
              <RiskBadge level={alert.severity} />
              <StatusBadge value={alert.status} meta={ALERT_STATUS_META} />
            </>
          )
        }
        footer={
          alert && (
            <div className="flex flex-col gap-2">
              <Can permission="alerts.reroute">
                <Button variant="outline" size="sm" className="w-full" onClick={() => setReroute(true)}>
                  <Route /> {t("Reroute alert")}
                </Button>
              </Can>
              {canDismissAlert(alert) && (
                <Can permission="alerts.dismiss">
                  <Button variant="outline" size="sm" className="w-full" onClick={() => setDismiss(true)}>
                    <XCircle /> {t("Dismiss alert")}
                  </Button>
                </Can>
              )}
            </div>
          )
        }
      >
        {alert && (
          <>
            <DetailSection title={t("Alert")}>
              <DetailRow label={t("Identifier")}>
                <CopyableId value={alert.id} display={alert.id.slice(0, 13)} />
              </DetailRow>
              <DetailRow label={t("Type")}>
                <StatusBadge value={alert.type} meta={ALERT_TYPE_META} />
              </DetailRow>
              <DetailRow label={t("Severity")}>
                <RiskBadge level={alert.severity} />
              </DetailRow>
              <DetailRow label={t("Status")}>
                <StatusBadge value={alert.status} meta={ALERT_STATUS_META} />
              </DetailRow>
              <DetailRow label={t("Patient reference")}>{alert.patientRef}</DetailRow>
              <DetailRow label={t("Patient")}>
                <Link href={`/admin/users/${alert.userId}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                  {t("Open patient")} <ArrowUpRight className="size-3" />
                </Link>
              </DetailRow>
            </DetailSection>

            <DetailSection title={t("Routing")}>
              <DetailRow label={t("Assigned to")}>
                {alert.routedTo ? (
                  <span className="flex flex-col items-end gap-0.5">
                    <span>{clinicianName(alert, t)}</span>
                    <StatusBadge value={alert.routedTo.status} meta={PSYCHOLOGIST_STATUS_META} />
                  </span>
                ) : (
                  <span className="text-warning">{t("Unrouted")}</span>
                )}
              </DetailRow>
              <DetailRow label={t("Escalation level")}>{t("Level {level}", { level: alert.escalationLevel })}</DetailRow>
              <DetailRow label={t("Escalated")}>{alert.escalatedAt ? formatDateTime(alert.escalatedAt) : t("Not escalated")}</DetailRow>
              <DetailRow label={t("SLA deadline")}>
                {alert.slaDeadline ? (
                  <span className={deadline?.overdue ? "text-destructive" : undefined}>
                    {formatDateTime(alert.slaDeadline)} · {deadline?.label}
                  </span>
                ) : (
                  "—"
                )}
              </DetailRow>
            </DetailSection>

            <DetailSection title={t("Timeline")}>
              <DetailRow label={t("Triggered")}>{formatDateTime(alert.triggeredAt)}</DetailRow>
              <DetailRow label={t("Acknowledged")}>
                {alert.acknowledgedAt ? (
                  <span className="flex flex-col items-end gap-0.5">
                    <span>{formatDateTime(alert.acknowledgedAt)}</span>
                    {alert.acknowledgedById && <span className="text-xs text-muted-foreground">{t("By {id}", { id: alert.acknowledgedById.slice(0, 8) })}</span>}
                  </span>
                ) : (
                  t("Not acknowledged")
                )}
              </DetailRow>
              <DetailRow label={t("Resolution")}>
                {alert.resolution ? <StatusBadge value={alert.resolution} meta={ALERT_RESOLUTION_META} /> : "—"}
              </DetailRow>
              <DetailRow label={t("Resolved")}>{alert.resolvedAt ? formatDateTime(alert.resolvedAt) : t("Not resolved")}</DetailRow>
            </DetailSection>

            <DetailSection title={t("Source")}>
              <DetailRow label={t("Crisis event")}>
                {alert.crisisEventId ? (
                  <Link
                    href={`/admin/crisis-events?focus=${alert.crisisEventId}`}
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    {t("Open crisis")} <ArrowUpRight className="size-3" />
                  </Link>
                ) : (
                  "—"
                )}
              </DetailRow>
              <DetailRow label={t("Waiting for a clinician")}>{alert.signal ? t("Yes") : t("No")}</DetailRow>
              <CrisisWordsRow words={alert.crisisWords} />
            </DetailSection>

            <PrivacyNote>
              {t("The alert description, its clinical context and any journal extract behind the alert are withheld from the admin API. Routing and status fields are the only operational data available.")}
            </PrivacyNote>
          </>
        )}
      </DetailDrawer>

      {alert && <RerouteDialog alert={alert} open={reroute} onOpenChange={setReroute} />}
      {alert && <DismissDialog alert={alert} open={dismiss} onOpenChange={setDismiss} />}
    </>
  );
}
