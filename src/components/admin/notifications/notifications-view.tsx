"use client";

import type { T } from "@/i18n/translate";
import { notificationText } from "@/lib/notification-text";
import { msg } from "@/i18n/translate";
import { useState } from "react";
import { Bell, Check, CheckCheck, Inbox, Mail, Megaphone, MessageSquare, MoreHorizontal, Trash2, Users, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, FormDialog } from "@/components/admin/shared/form-dialog";
import { DataTable, Pagination, type Column } from "@/components/admin/shared/data-table";
import { ConfirmDialog } from "@/components/admin/shared/confirm-dialog";
import { DateRangeFilter, FilterBar, optionsFrom, SelectFilter } from "@/components/admin/shared/filters";
import { ListCard } from "@/components/admin/shared/list-card";
import { PageHeader } from "@/components/admin/shared/page-header";
import { Can } from "@/components/admin/shared/permission";
import { StatCard, StatGrid } from "@/components/admin/shared/stat-card";
import { StatusBadge } from "@/components/admin/shared/status-badge";
import { useAdminSession } from "@/components/admin/providers/admin-session-provider";
import { NotificationLink } from "@/components/admin/notifications/notification-link";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { useListState } from "@/hooks/admin/use-list-state";
import { notificationsApi, type NotificationFilters } from "@/lib/api/operations";
import { isMyNotification } from "@/lib/notification-actions";
import { NOTIFICATION_PRIORITY_META } from "@/lib/constants/status";
import { formatDateTime, formatNumber, formatPercent, formatRelative, humanize } from "@/lib/formatters";
import { NOTIFICATION_TYPES, type AdminNotification, type BroadcastAudience, type NotificationAudience, type NotificationType } from "@/types/admin";
import { useT } from "@/i18n/I18nProvider";

type Filters = Omit<NotificationFilters, "page" | "limit">;

const INITIAL: Filters = { read: false };

const TYPE_LABEL: Record<NotificationType, string> = {
  PAYMENT: msg("Payment"), REPORT_READY: msg("Report ready"), SUBSCRIPTION_EXPIRY: msg("Subscription expiry"), RISK_ALERT: msg("Risk alert"),
  CRISIS: msg("Crisis"), SYSTEM: msg("System"), ASSESSMENT_READY: msg("Assessment ready"), SESSION_REMINDER: msg("Session reminder"),
  PATIENT_ASSIGNED: msg("Patient assigned"), ASSIGNMENT_ACCEPTED: msg("Assignment accepted"), ASSIGNMENT_DECLINED: msg("Assignment declined"),
  CLINICAL_ALERT: msg("Clinical alert"), WEEKLY_REPORT_READY: msg("Weekly report ready"), REPORT_ESCALATION: msg("Report escalation"),
  SECURE_MESSAGE: msg("Secure message"), COVERAGE_ASSIGNED: msg("Coverage assigned"), LICENSE_EXPIRY: msg("Licence expiry"),
};

const CHANNEL_LABEL: Record<string, string> = { email: msg("Email"), push: msg("Push"), sms: msg("SMS"), in_app: msg("In app"), slack: "Slack", IN_APP: msg("In app"), EMAIL: msg("Email") };

const CHANNEL_ICONS: Record<string, typeof Mail> = {
  email: Mail,
  push: Bell,
  sms: MessageSquare,
  in_app: Inbox,
};

const AUDIENCE_LABEL: Record<NotificationAudience, string> = { ADMIN: msg("Admin team"), PSYCHOLOGIST: msg("Clinician"), PATIENT: msg("Patient") };

function audience(notification: AdminNotification, t: T): string {
  const who = t(AUDIENCE_LABEL[notification.audience]);
  return notification.recipient ? `${who} · ${notification.recipient}` : who;
}

const BROADCAST_AUDIENCES: Array<{ value: BroadcastAudience; label: string; hint: string }> = [
  { value: "PSYCHOLOGISTS", label: msg("All active clinicians"), hint: msg("e.g. a maintenance window or a new procedure.") },
  { value: "ADMINS", label: msg("Admin team"), hint: msg("Internal heads-up.") },
  { value: "PATIENTS", label: msg("All active patients"), hint: msg("Reaches every patient. Use sparingly.") },
];

function BroadcastDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [audienceValue, setAudience] = useState<BroadcastAudience>("PSYCHOLOGISTS");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "HIGH" | "URGENT">("NORMAL");
  const mutation = useApiMutation(() => notificationsApi.broadcast({ audience: audienceValue, title: title.trim(), message: message.trim(), priority }), {
    invalidate: ["notifications"],
    successMessage: (r) => t.n(r.sent, "Sent to {count} recipient", "Sent to {count} recipients", { count: formatNumber(r.sent) }),
    onSuccess: onClose,
  });
  const hint = BROADCAST_AUDIENCES.find((a) => a.value === audienceValue)?.hint;
  const hintText = hint ? t(hint) : undefined;
  return (
    <FormDialog error={mutation.error}
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("Send an announcement")}
      description={t("An operational message delivered in-app to a whole audience. It is recorded in the audit log with the recipient count.")}
      submitLabel={t("Send")}
      isPending={mutation.isPending}
      canSubmit={title.trim().length > 0 && message.trim().length > 0}
      onSubmit={() => void mutation.mutate(undefined)}
    >
      <Field label={t("Audience")} htmlFor="bc-audience" hint={hintText}>
        <Select value={audienceValue} onValueChange={(v) => setAudience(v as BroadcastAudience)}>
          <SelectTrigger id="bc-audience"><SelectValue /></SelectTrigger>
          <SelectContent>{BROADCAST_AUDIENCES.map((a) => <SelectItem key={a.value} value={a.value}>{t(a.label)}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
      <Field label={t("Title")} htmlFor="bc-title">
        <Input id="bc-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label={t("Message")} htmlFor="bc-message" hint={`${message.length}/1000`}>
        <Textarea id="bc-message" rows={4} value={message} maxLength={1000} onChange={(e) => setMessage(e.target.value)} />
      </Field>
      <Field label={t("Priority")} htmlFor="bc-priority">
        <Select value={priority} onValueChange={(v) => setPriority(v as typeof priority)}>
          <SelectTrigger id="bc-priority"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="NORMAL">{t("Normal")}</SelectItem>
            <SelectItem value="HIGH">{t("High")}</SelectItem>
            <SelectItem value="URGENT">{t("Urgent")}</SelectItem>
          </SelectContent>
        </Select>
      </Field>
    </FormDialog>
  );
}

export function NotificationsView() {
  const t = useT();
  const list = useListState<Filters>(INITIAL, 20);
  const { filters, update } = list;
  const [deleting, setDeleting] = useState<AdminNotification | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [broadcasting, setBroadcasting] = useState(false);
  const { admin } = useAdminSession();

  const q = useApiQuery(["notifications", "list", list.params], () => notificationsApi.list(list.params));
  const total = useApiQuery(["notifications", "count"], () => notificationsApi.list({ limit: 1 }));
  const unread = useApiQuery(["notifications", "count", "unread"], () => notificationsApi.list({ read: false, limit: 1 }));
  const summary = useApiQuery(["notifications", "summary"], () => notificationsApi.summary());
  const markAll = useApiMutation(() => notificationsApi.markAllMineRead(), {
    invalidate: ["notifications"],
    successMessage: (r) => (r.updated ? t("{count} marked as read", { count: r.updated }) : t("Nothing to mark")),
  });

  const markRead = useApiMutation((id: string) => notificationsApi.markRead(id), {
    invalidate: ["notifications"],
    successMessage: t("Marked as read"),
    onSuccess: () => setBusyId(null),
    onError: () => setBusyId(null),
  });
  const remove = useApiMutation((id: string) => notificationsApi.remove(id), {
    invalidate: ["notifications"],
    successMessage: t("Notification deleted"),
  });

  const totalCount = total.data?.total ?? 0;
  const unreadCount = unread.data?.total ?? 0;

  const columns: Column<AdminNotification>[] = [
    {
      id: "notification",
      header: t("Notification"),
      cell: (n) => (
        <div className="min-w-0 max-w-md">
          <p className="flex items-center gap-1.5 truncate font-medium">
            {!n.isRead && <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-label={t("Unread")} />}
            {notificationText(n.title, t)}
          </p>
          <p className="line-clamp-1 text-xs text-muted-foreground">{notificationText(n.message, t)}</p>
        </div>
      ),
    },
    { id: "type", header: t("Type"), hideBelow: "lg", cell: (n) => <span className="text-muted-foreground">{t(TYPE_LABEL[n.type] ?? humanize(n.type))}</span> },
    { id: "priority", header: t("Priority"), cell: (n) => <StatusBadge value={n.priority} meta={NOTIFICATION_PRIORITY_META} /> },
    {
      id: "reference",
      header: t("Opens"),
      cell: (n) => <NotificationLink notification={n} onNavigate={() => !n.isRead && isMyNotification(n, admin.id) && void markRead.mutate(n.id)} />,
    },
    { id: "audience", header: t("Audience"), hideBelow: "md", cell: (n) => <span className="text-muted-foreground">{audience(n, t)}</span> },
    {
      id: "channels",
      header: t("Channels"),
      hideBelow: "xl",
      cell: (n) =>
        n.channels.length === 0 ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <span className="flex flex-wrap gap-1">
            {n.channels.map((c) => {
              const Icon = CHANNEL_ICONS[c] ?? Zap;
              return (
                <Badge key={c} tone="outline">
                  <Icon aria-hidden />
                  {t(CHANNEL_LABEL[c] ?? humanize(c))}
                </Badge>
              );
            })}
          </span>
        ),
    },
    {
      id: "sent",
      header: t("Sent"),
      cell: (n) => (
        <div>
          <p className="text-[13px]">{formatDateTime(n.createdAt)}</p>
          <p className="text-xs text-muted-foreground">
            {n.isRead && n.readAt ? t("Read {time}", { time: formatRelative(n.readAt) }) : t("Not read")}
          </p>
        </div>
      ),
    },
    {
      id: "actions",
      header: <span className="sr-only">{t("Actions")}</span>,
      align: "right",
      className: "w-px",
      cell: (n) => isMyNotification(n, admin.id) && (
        <Can permission="notifications.manage">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("Actions for {title}", { title: notificationText(n.title, t) })}
                onClick={(e) => e.stopPropagation()}
                disabled={busyId === n.id}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                disabled={n.isRead || busyId === n.id}
                onSelect={() => {
                  setBusyId(n.id);
                  void markRead.mutate(n.id);
                }}
              >
                <Check /> {t("Mark as read")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => setDeleting(n)}>
                <Trash2 /> {t("Delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Can>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Notifications")}
        description={t("Every message the platform sent to patients, clinicians and the admin team. You can only mark or delete the ones in your own inbox.")}
        actions={
          <Can permission="notifications.manage">
            <Button size="sm" variant="outline" loading={markAll.isPending} onClick={() => void markAll.mutate(undefined)} disabled={!summary.data?.mineUnread}>
              <CheckCheck /> {t("Mark my inbox read")}{summary.data?.mineUnread ? ` (${summary.data.mineUnread})` : ""}
            </Button>
            <Button size="sm" onClick={() => setBroadcasting(true)}>
              <Megaphone /> {t("Send announcement")}
            </Button>
          </Can>
        }
      />

      <StatGrid>
        <StatCard label={t("Notifications")} icon={Bell} loading={total.isLoading} error={total.error} onRetry={total.refetch} value={formatNumber(totalCount)} hint={t("All time")} />
        <StatCard
          label={t("Unread")}
          icon={Inbox}
          emphasis={unreadCount > 0 ? "warning" : "success"}
          loading={unread.isLoading}
          error={unread.error}
          onRetry={unread.refetch}
          value={formatNumber(unreadCount)}
          hint={t("Not opened by the recipient")}
        />
        <StatCard
          label={t("Read")}
          icon={CheckCheck}
          loading={total.isLoading}
          error={total.error ?? unread.error}
          onRetry={() => void Promise.all([total.refetch(), unread.refetch()])}
          value={formatNumber(Math.max(totalCount - unreadCount, 0))}
          hint={t("Opened by the recipient")}
        />
        <StatCard
          label={t("Unread share")}
          icon={Users}
          loading={total.isLoading || unread.isLoading}
          error={total.error ?? unread.error}
          onRetry={() => void Promise.all([total.refetch(), unread.refetch()])}
          value={formatPercent(totalCount > 0 ? (unreadCount / totalCount) * 100 : 0)}
          hint={t("Unread ÷ all notifications")}
        />
      </StatGrid>

      <ListCard title={t("Delivery log")} description={t("Newest first")}>
        <FilterBar onReset={list.reset} canReset={list.isFiltered}>
          <SelectFilter
            label={t("Audience")}
            allLabel={t("Everyone")}
            value={filters.mine ? "MINE" : filters.audience}
            options={[
              { value: "MINE", label: t("My admin inbox") },
              { value: "ADMIN", label: `${t("Admin team")}${summary.data ? ` · ${t("{count} unread", { count: summary.data.unread.ADMIN })}` : ""}` },
              { value: "PSYCHOLOGIST", label: `${t("Clinicians")}${summary.data ? ` · ${t("{count} unread", { count: summary.data.unread.PSYCHOLOGIST })}` : ""}` },
              { value: "PATIENT", label: `${t("Patients")}${summary.data ? ` · ${t("{count} unread", { count: summary.data.unread.PATIENT })}` : ""}` },
            ]}
            onChange={(v) => update(v === "MINE" ? { mine: true, audience: undefined } : { mine: undefined, audience: v as NotificationAudience | undefined })}
          />
          <SelectFilter
            label={t("Type")}
            value={filters.type}
            options={optionsFrom(NOTIFICATION_TYPES, TYPE_LABEL)}
            onChange={(v) => update({ type: v as NotificationType })}
          />
          <SelectFilter
            label={t("State")}
            allLabel={t("All notifications")}
            value={filters.read === undefined ? undefined : String(filters.read)}
            options={[
              { value: "false", label: t("Unread") },
              { value: "true", label: t("Read") },
            ]}
            onChange={(v) => update({ read: v === undefined ? undefined : v === "true" })}
          />
          <DateRangeFilter
            value={{ from: filters.from }}
            onChange={(r) => update({ from: r.from })}
            allLabel={t("Any send date")}
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={q.data?.data}
          rowKey={(n) => n.id}
          isLoading={q.isLoading}
          error={q.error}
          onRetry={q.refetch}
          emptyTitle={list.isFiltered ? t("No notifications match these filters") : t("No notifications sent yet")}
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

      {broadcasting && <BroadcastDialog onClose={() => setBroadcasting(false)} />}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t("Delete this notification from your inbox?")}
        description={t("It disappears from your inbox and from this list. Notifications sent to clinicians, patients and other administrators cannot be deleted.")}
        confirmLabel={t("Delete")}
        destructive
        isPending={remove.isPending}
        onConfirm={async () => {
          if (!deleting) return false;
          return !!(await remove.mutate(deleting.id));
        }}
      />
    </div>
  );
}
