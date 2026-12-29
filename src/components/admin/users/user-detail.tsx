"use client";

import { useT } from "@/i18n/I18nProvider";
import { msg } from "@/i18n/translate";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Minus,
  MoreHorizontal,
  PencilLine,
  ShieldBan,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChartCard } from "@/components/admin/charts/chart-card";
import { RiskTrendChart } from "@/components/admin/charts/risk-trend-chart";
import { ConfirmDialog } from "@/components/admin/shared/confirm-dialog";
import { CopyableId, DetailRow, DetailSection, PrivacyNote } from "@/components/admin/shared/detail";
import { ErrorState, PageSkeleton } from "@/components/admin/shared/states";
import { MetricCard } from "@/components/admin/shared/stat-card";
import { RiskBadge, StatusBadge } from "@/components/admin/shared/status-badge";
import { useAdminSession } from "@/components/admin/providers/admin-session-provider";
import { describeApiError, useApiMutation } from "@/hooks/admin/use-api-mutation";
import { invalidateQueries, useApiQuery } from "@/hooks/admin/use-api-query";
import { ApiError } from "@/lib/api/client";
import { usersApi } from "@/lib/api/users";
import {
  ALERT_STATUS_META,
  ALERT_TYPE_META,
  CRISIS_STATUS_META,
  DISEASE_LABELS,
  LANGUAGE_LABELS,
  RISK_META,
  TRIGGER_META,
  USER_STATUS_META,
} from "@/lib/constants/status";
import {
  deletedToastMessage,
  openCaseCount,
  openCaseIds,
  readOpenCasesConflict,
  type OpenCases,
} from "@/lib/open-cases";
import { formatDate, formatDateTime, formatNumber, formatRelative, patientRef } from "@/lib/formatters";
import type {
  AdminUserDetail,
  AlertStatus,
  AlertType,
  ClosedContact,
  CrisisStatus,
  RiskHistoryPoint,
  RiskLevel,
  TriggerType,
} from "@/types/admin";
import { cn } from "@/lib/utils";
import { UserEditDialog, UserStatusDialog } from "./user-dialogs";

/** The contact is asked for with a reason, which the API records before it answers. Never cached: it leaves with the page. */
function ClosedContactSection({ userId }: { userId: string }) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const [contact, setContact] = useState<ClosedContact | null>(null);
  const read = useApiMutation((reason: string) => usersApi.closedContact(userId, reason), { onSuccess: (data) => setContact(data) });
  return (
    <DetailSection title={t("Account closed with an open alert and no clinician")}>
      {contact ? (
        <>
          <DetailRow label={t("First name")}>{contact.firstName ?? t("Not recorded")}</DetailRow>
          <DetailRow label={t("Phone")}>{contact.phone ? <a href={`tel:${contact.phone}`}>{contact.phone}</a> : t("Not recorded")}</DetailRow>
          <DetailRow label={t("Email")}>{contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : t("Not recorded")}</DetailRow>
        </>
      ) : (
        <DetailRow label={t("Contact")}>
          <Button variant="outline" size="sm" onClick={() => setAsking(true)}>{t("Show the contact")}</Button>
        </DetailRow>
      )}
      <DetailRow label={t("Kept until")}>{t("The alert is handled, or a clinician takes it")}</DetailRow>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t("Show the contact of this patient?")}
        description={t("No clinician holds the open alert. Your name, the time and the reason are recorded in the audit log.")}
        confirmLabel={t("Show the contact")}
        reason={{ label: t("Reason"), placeholder: t("Why do you need to reach this patient?"), maxLength: 300 }}
        isPending={read.isPending}
        onConfirm={async (reason) => (await read.mutate(reason)) !== undefined}
      />
    </DetailSection>
  );
}

function OverviewTab({ user }: { user: AdminUserDetail }) {
  const health = user.riskLevel !== undefined;
  const t = useT();
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {user.closedContactAvailable && <ClosedContactSection userId={user.id} />}
      <DetailSection title={t("Account")}>
        <DetailRow label={t("Patient reference")}>{patientRef(user.patientNumber)}</DetailRow>
        <DetailRow label={t("Nickname")}>{user.nickname}</DetailRow>
        <DetailRow label={t("Email")}>{user.email}</DetailRow>
        <DetailRow label={t("Language")}>{t(LANGUAGE_LABELS[user.language] ?? user.language)}</DetailRow>
        <DetailRow label={t("Status")}>
          <StatusBadge value={user.status} meta={USER_STATUS_META} />
        </DetailRow>
        <DetailRow label={t("Joined")}>{formatDateTime(user.createdAt)}</DetailRow>
        <DetailRow label={t("Last active")}>{user.lastActiveAt ? formatRelative(user.lastActiveAt) : t("Never")}</DetailRow>
        <DetailRow label={t("Identifier")}>
          <CopyableId value={user.id} display={user.id.slice(0, 13)} />
        </DetailRow>
      </DetailSection>
      <div className="space-y-5">
        {health && (
        <DetailSection title={t("Clinical metadata")}>
          <DetailRow label={t("Latest risk level")}>
            <RiskBadge level={user.riskLevel} />
          </DetailRow>
          <DetailRow label={t("Detected orientation")}>{user.detectedDisease ? t(DISEASE_LABELS[user.detectedDisease]) : t("Not determined")}</DetailRow>
          <DetailRow label={t("Crises detected")}>{formatNumber(user.crisisCount)}</DetailRow>
        </DetailSection>
        )}
        <DetailSection title={t("Behavioural baseline")}>
          <DetailRow label={t("Baseline WPM")}>{formatNumber(user.baselineWpm, 1)}</DetailRow>
          <DetailRow label={t("Baseline backspace rate")}>{formatNumber(user.baselineBackspace, 2)}</DetailRow>
        </DetailSection>
      </div>
      <PrivacyNote>
        {t("Mira transcripts, summaries, reports, journal content and clinician notes are never available in the admin platform.")}
      </PrivacyNote>
    </div>
  );
}

type Trajectory = "worsening" | "improving" | "stable";

/** Summary of an ordered risk history: latest, peak, and direction first → last assessment. */
function summarize(points: RiskHistoryPoint[]) {
  if (points.length === 0) return null;
  const sorted = [...points].sort(
    (a, b) => new Date(a.completedAt ?? a.createdAt).getTime() - new Date(b.completedAt ?? b.createdAt).getTime(),
  );
  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  const peak = sorted.reduce((max, p) => (RISK_META[p.riskLevel].rank > RISK_META[max.riskLevel].rank ? p : max), first);
  const delta = RISK_META[latest.riskLevel].rank - RISK_META[first.riskLevel].rank;
  const trajectory: Trajectory = delta > 0 ? "worsening" : delta < 0 ? "improving" : "stable";
  const highOrAbove = sorted.filter((p) => RISK_META[p.riskLevel].rank >= RISK_META.HIGH.rank).length;
  return { count: sorted.length, latest, peak, trajectory, highOrAbove };
}

const TRAJECTORY_META: Record<Trajectory, { label: string; icon: typeof TrendingUp; className: string }> = {
  worsening: { label: msg("Worsening"), icon: TrendingUp, className: "text-destructive" },
  improving: { label: msg("Improving"), icon: TrendingDown, className: "text-success" },
  stable: { label: msg("Stable"), icon: Minus, className: "text-muted-foreground" },
};

function RiskSummary({ points }: { points: RiskHistoryPoint[] }) {
  const t = useT();
  const summary = summarize(points);
  if (!summary) return null;
  const trend = TRAJECTORY_META[summary.trajectory];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <MetricCard label={t("Latest assessment")} value={<RiskBadge level={summary.latest.riskLevel} className="text-[13px]" />} hint={formatDate(summary.latest.completedAt ?? summary.latest.createdAt)} />
      <MetricCard label={t("Peak level")} value={<RiskBadge level={summary.peak.riskLevel} className="text-[13px]" />} hint={formatDate(summary.peak.completedAt ?? summary.peak.createdAt)} />
      <MetricCard
        label={t("Trajectory")}
        value={
          <span className={cn("inline-flex items-center gap-1.5", trend.className)}>
            <trend.icon className="size-4" aria-hidden />
            {t(trend.label)}
          </span>
        }
        hint={t("First → latest assessment")}
      />
      <MetricCard
        label={t("Assessments")}
        value={formatNumber(summary.count)}
        hint={summary.highOrAbove > 0 ? t("{count} at high or critical", { count: formatNumber(summary.highOrAbove) }) : t("None at high or critical")}
      />
    </div>
  );
}

export function RiskHistoryPanel({ userId }: { userId: string }) {
  const t = useT();
  const q = useApiQuery(["users", "risk-history", userId], () => usersApi.riskHistory(userId));
  const points = q.data ?? [];
  return (
    <div className="space-y-5">
      {!q.isLoading && !q.error && <RiskSummary points={points} />}
      <ChartCard
        title={t("Risk level over time")}
        description={t("Mira diagnostic results (metadata only)")}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={q.refetch}
        isEmpty={points.length === 0}
        emptyLabel={t("No assessed Mira sessions for this patient")}
        height={240}
        table={{
          columns: [t("Date"), t("Risk level"), t("Orientation"), t("Confidence")],
          rows: points.map((p) => [
            formatDate(p.completedAt ?? p.createdAt),
            t(RISK_META[p.riskLevel].label),
            p.orientation ? t(DISEASE_LABELS[p.orientation]) : "—",
            p.confidence === null ? "—" : `${Math.round(p.confidence * 100)}%`,
          ]),
        }}
      >
        <RiskTrendChart points={points} />
      </ChartCard>
    </div>
  );
}

type DeletedCounts = { closedCrises: number; closedAlerts: number; closedEmergencies: number };

function CaseGroup({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title} · {count}
      </p>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}

function CaseLink({ href, label }: { href: string; label: string }) {
  const t = useT();
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" className="text-[13px] font-medium text-primary underline-offset-4 hover:underline">
      {label}
    </Link>
  );
}

/** The open cases a deletion will close, grouped; names of clinicians are shown, never their notes or the patient's words. */
function OpenCasesList({ cases }: { cases: OpenCases }) {
  const t = useT();
  return (
    <div className="space-y-4">
      <p className="font-medium">{t("These open cases will be closed:")}</p>
      {cases.crises.length > 0 && (
        <CaseGroup title={t("Crisis events")} count={cases.crises.length}>
          {cases.crises.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 text-[13px]">
              <StatusBadge value={c.status as CrisisStatus} meta={CRISIS_STATUS_META} />
              <StatusBadge value={c.triggerType as TriggerType} meta={TRIGGER_META} />
              <RiskBadge level={c.severity as RiskLevel} />
              <span className="text-muted-foreground">{t("opened {when}", { when: formatRelative(c.createdAt) })}</span>
              <CaseLink href={`/admin/crisis-events?focus=${c.id}`} label={t("Open, in a new tab")} />
            </li>
          ))}
        </CaseGroup>
      )}
      {cases.alerts.length > 0 && (
        <CaseGroup title={t("Clinical alerts")} count={cases.alerts.length}>
          {cases.alerts.map((a) => {
            const holder = a.routedTo ? [a.routedTo.firstName, a.routedTo.lastName].filter(Boolean).join(" ") || t("a clinician") : null;
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-2 text-[13px]">
                <StatusBadge value={a.type as AlertType} meta={ALERT_TYPE_META} />
                <StatusBadge value={a.status as AlertStatus} meta={ALERT_STATUS_META} />
                <RiskBadge level={a.severity as RiskLevel} />
                <span className="text-muted-foreground">{holder ? t("held by {name}", { name: holder }) : t("waiting for a clinician")}</span>
                <span className="text-muted-foreground">· {t("triggered {when}", { when: formatRelative(a.triggeredAt) })}</span>
                <CaseLink href={`/admin/clinical-alerts?focus=${a.id}`} label={t("Open, in a new tab")} />
              </li>
            );
          })}
        </CaseGroup>
      )}
      {cases.emergencies.length > 0 && (
        <CaseGroup title={t("Emergency cases")} count={cases.emergencies.length}>
          {cases.emergencies.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-2 text-[13px]">
              <span>{e.transferredAt ? t("Transferred") : t("Not yet transferred")}</span>
              <span className="text-muted-foreground">{t("opened {when}", { when: formatRelative(e.createdAt) })}</span>
              <CaseLink href="/admin/emergency" label={t("Open the emergency cases, in a new tab")} />
            </li>
          ))}
        </CaseGroup>
      )}
    </div>
  );
}

/**
 * The deletion window. The open cases are read each time it opens (never from cache). Each one is confirmed by id with the
 * reason; a case opened or closed since the read answers 409 and the lists are shown again.
 */
function DeleteAccountDialog({ user, onOpenChange }: { user: AdminUserDetail; onOpenChange: (open: boolean) => void }) {
  const t = useT();
  const router = useRouter();
  const [cases, setCases] = useState<OpenCases | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const [moved, setMoved] = useState(false);

  // A new user or a retry starts a new read: adjusted during render, not in the effect below.
  const [requested, setRequested] = useState({ id: user.id, attempt: 0 });
  if (requested.id !== user.id || requested.attempt !== attempt) {
    setRequested({ id: user.id, attempt });
    setLoading(true);
    setLoadError(null);
  }

  useEffect(() => {
    let current = true;
    usersApi.openCases(user.id).then(
      (data) => {
        if (!current) return;
        setCases(data);
        setLoading(false);
      },
      (error: unknown) => {
        if (!current) return;
        setLoadError(error instanceof ApiError ? error : new ApiError("Open cases could not be loaded.", 0));
        setLoading(false);
      },
    );
    return () => {
      current = false;
    };
  }, [user.id, attempt]);

  const submit = async (reason: string): Promise<boolean> => {
    if (!cases || pending) return false;
    setPending(true);
    setMoved(false);
    try {
      const counts: DeletedCounts = await usersApi.remove(user.id, { reason, confirmedCaseIds: openCaseIds(cases) });
      invalidateQueries("users", "dashboard", "crisis-events", "clinical-alerts", "emergency", "assignments", "psychologists", "coverage");
      toast.success(deletedToastMessage(counts, t));
      router.push("/admin/users");
      return true;
    } catch (error) {
      const fresh = error instanceof ApiError && error.status === 409 ? readOpenCasesConflict(error.payload) : null;
      if (fresh) {
        setCases(fresh);
        setMoved(true);
        return false;
      }
      const apiError = error instanceof ApiError ? error : new ApiError("Unexpected error", 0);
      const { title, description } = describeApiError(apiError, t);
      toast.error(title, { description });
      return false;
    } finally {
      setPending(false);
    }
  };

  let content: ReactNode;
  if (loadError) {
    content = (
      <div role="alert" className="space-y-3 text-sm">
        <p>{t("The open cases could not be loaded, so the account cannot be deleted yet. Nothing was changed.")}</p>
        <Button variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
          {t("Retry")}
        </Button>
      </div>
    );
  } else if (loading || !cases) {
    content = <p className="text-sm text-muted-foreground">{t("Checking open cases…")}</p>;
  } else if (openCaseCount(cases).total === 0) {
    content = <p className="text-sm">{t("No open crisis, alert or emergency case.")}</p>;
  } else {
    content = <OpenCasesList cases={cases} />;
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("Delete {patient}?", { patient: patientRef(user.patientNumber) })}
      description={t("The account is soft-deleted: it disappears from lists and the patient can no longer use it. This is recorded in the audit log.")}
      confirmLabel={t("Delete account")}
      destructive
      reason={{ label: t("Reason for deletion and for closing the open cases"), maxLength: 300 }}
      confirmDisabled={loading || !!loadError || !cases || pending}
      isPending={pending}
      onConfirm={submit}
    >
      {moved && (
        <p role="alert" className="text-sm text-destructive">
          {t("The open cases changed since you opened this window. Review them before deleting.")}
        </p>
      )}
      {content}
    </ConfirmDialog>
  );
}

export function UserDetail({ userId }: { userId: string }) {
  const t = useT();
  const { can } = useAdminSession();
  const q = useApiQuery(["users", "detail", userId], () => usersApi.get(userId));
  const [dialog, setDialog] = useState<"status" | "edit" | "delete" | null>(null);

  if (q.error && !q.data) {
    return (
      <Card>
        <ErrorState error={q.error} onRetry={q.refetch} />
      </Card>
    );
  }
  const user = q.data;
  if (!user) return <PageSkeleton />;

  const deleted = !!user.deletedAt;
  // Absent for SUPPORT: the API returns no health data to it.
  const health = user.riskLevel !== undefined;
  const hasActions = can("users.status") || can("users.update") || can("users.delete");

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> {t("All users")}
      </Link>
      <Card className="overflow-hidden">
        <div className="relative border-b bg-gradient-to-r from-primary-soft via-card to-card px-5 py-5 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <span
                className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-auth-panel-2 text-lg font-semibold text-primary-foreground shadow-md ring-1 ring-inset ring-white/10"
                aria-hidden
              >
                {user.nickname.trim().slice(0, 2).toUpperCase() || "?"}
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold tabular-nums tracking-tight sm:text-[22px]">{patientRef(user.patientNumber)}</h1>
                  <CopyableId value={user.id} display={user.id.slice(0, 8)} />
                </div>
                <p className="truncate text-sm text-muted-foreground">
                  {user.nickname} · {t("joined {date}", { date: formatDate(user.createdAt) })}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <StatusBadge value={user.status} meta={USER_STATUS_META} />
                  {health && <RiskBadge level={user.riskLevel} />}
                  {deleted && <Badge tone="danger">{t("Deleted {date}", { date: formatDate(user.deletedAt) })}</Badge>}
                </div>
              </div>
            </div>
            {hasActions && !deleted && (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {can("users.status") && (
                  <Button variant="outline" size="sm" onClick={() => setDialog("status")}>
                    <ShieldBan /> {t("Change status")}
                  </Button>
                )}
                {(can("users.update") || can("users.delete")) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="icon-sm" aria-label={t("More actions")}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      {can("users.update") && (
                        <DropdownMenuItem onSelect={() => setDialog("edit")}>
                          <PencilLine /> {t("Edit account details")}
                        </DropdownMenuItem>
                      )}
                      {can("users.delete") && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem destructive onSelect={() => setDialog("delete")}>
                            <Trash2 /> {t("Delete account")}
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            )}
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-px bg-border sm:grid-cols-3 xl:grid-cols-5">
          {[
            ...(health ? [{ label: t("Risk level"), value: <RiskBadge level={user.riskLevel} /> },
            {
              label: t("Crises detected"),
              value: <span className={cn("tabular-nums", user.crisisCount > 0 && "text-serious")}>{formatNumber(user.crisisCount)}</span>,
            },
            { label: t("Orientation"), value: user.detectedDisease ? t(DISEASE_LABELS[user.detectedDisease]) : t("Not determined") }] : []),
            { label: t("Last active"), value: user.lastActiveAt ? formatRelative(user.lastActiveAt) : t("Never") },
            { label: t("Language"), value: t(LANGUAGE_LABELS[user.language] ?? user.language) },
          ].map((fact) => (
            <div key={fact.label} className="min-w-0 bg-card px-5 py-3">
              <dt className="text-[11px] font-medium uppercase tracking-wide text-subtle-foreground">{fact.label}</dt>
              <dd className="mt-1 truncate text-sm font-medium">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">
            <UserRound /> {t("Overview")}
          </TabsTrigger>
          {can("users.riskHistory") && (
            <TabsTrigger value="risk">
              <TrendingUp /> {t("Risk history")}
            </TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="overview">
          <OverviewTab user={user} />
        </TabsContent>
        {can("users.riskHistory") && (
          <TabsContent value="risk">
            <RiskHistoryPanel userId={user.id} />
          </TabsContent>
        )}
      </Tabs>

      {dialog === "status" && <UserStatusDialog user={user} open onOpenChange={(o) => !o && setDialog(null)} />}
      {dialog === "edit" && <UserEditDialog user={user} open onOpenChange={(o) => !o && setDialog(null)} />}
      {dialog === "delete" && <DeleteAccountDialog user={user} onOpenChange={(o) => !o && setDialog(null)} />}
    </div>
  );
}
