"use client";

import { useState } from "react";
import { Ban, History, Pause, Send, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { familyApi, type FamilyAuditRow, type FamilyFilters, type FamilyLinkRow, type FamilyStatus } from "@/lib/api/family";
import { USER_STATUS_META, type StatusMeta } from "@/lib/constants/status";
import { msg } from "@/i18n/translate";
import type { UserStatus } from "@/types/admin";
import { formatDateTime, formatNumber } from "@/lib/formatters";
import { useT } from "@/i18n/I18nProvider";

const STATUS_META: Record<FamilyStatus, StatusMeta> = {
  DRAFT: { label: msg("Draft"), tone: "neutral" },
  PENDING_REVIEW: { label: msg("Pending clinician"), tone: "warning" },
  APPROVED: { label: msg("Approved"), tone: "info" },
  ACTIVE: { label: msg("Active"), tone: "success" },
  REJECTED: { label: msg("Rejected"), tone: "neutral" },
  SUSPENDED: { label: msg("Suspended"), tone: "warning" },
  REVOKED: { label: msg("Revoked"), tone: "danger" },
  AUTONOMOUS: { label: msg("Without clinician"), tone: "info" },
};
const STATUSES = Object.keys(STATUS_META) as FamilyStatus[];
const RELATIONSHIP: Record<FamilyLinkRow["relationship"], string> = { MOTHER: msg("Mother"), FATHER: msg("Father"), LEGAL_GUARDIAN: msg("Legal guardian"), OTHER_CAREGIVER: msg("Other caregiver") };
const EVENT_LABEL: Record<string, string> = {
  CHILD_PROFILE_CREATED: msg("Child profile created"), FAMILY_LINK_SUBMITTED: msg("Request sent"), FAMILY_LINK_APPROVED: msg("Approved by clinician"),
  FAMILY_LINK_REJECTED: msg("Rejected by clinician"), FAMILY_LINK_ACTIVATED: msg("Confirmed by parent"), FAMILY_LINK_SUSPENDED: msg("Suspended"),
  FAMILY_LINK_REINSTATED: msg("Reinstated"), FAMILY_LINK_REVOKED: msg("Revoked"), FAMILY_LINK_REASSIGNED: msg("Sent to another clinician"), FAMILY_LINK_AUTONOMOUS: msg("Started without a clinician"),
  FAMILY_PERMISSIONS_CHANGED: msg("Permissions changed"), FAMILY_DATA_VIEWED: msg("Parent viewed data"), CHILD_SIGN_IN_ENABLED: msg("Child sign-in issued"),
  RELATIONSHIP_CREATED: msg("Clinical relationship opened"), TRACK_ASSIGNED: msg("Care path set"), TRACK_REASSIGNED: msg("Care path changed"),
};

type Stop = { row: FamilyLinkRow; action: "suspend" | "revoke" };

/**
 * Family access in the back office: accounts, links and states, for support and incidents. An admin can stop access
 * and route a pending request to the right clinician. Approving, reinstating and permissions stay clinical decisions,
 * and no observation or note is shown here.
 */
export function FamilyView() {
  const t = useT();
  const list = useListState<FamilyFilters>({}, 25, { id: "family-links", urlKeys: ["status"] });
  const q = useApiQuery(["family-links", list.params], () => familyApi.list(list.params), { keepPrevious: true });
  const [stop, setStop] = useState<Stop | null>(null);
  const [reassigning, setReassigning] = useState<FamilyLinkRow | null>(null);
  const [auditOf, setAuditOf] = useState<FamilyLinkRow | null>(null);
  const halt = useApiMutation(
    ({ row, action, reason }: Stop & { reason: string }) => (action === "suspend" ? familyApi.suspend(row.id, row.version, reason) : familyApi.revoke(row.id, row.version, reason)),
    { invalidate: ["family-links"], successMessage: (_r, v) => (v.action === "suspend" ? t("Family access suspended") : t("Family access revoked")) },
  );

  const by = q.data?.meta.byStatus ?? {};
  const columns: Column<FamilyLinkRow>[] = [
    {
      id: "child", header: t("Child"), hideable: false,
      cell: (r) => <div><p className="font-medium">{r.child.firstName ?? "—"} <span className="text-xs text-muted-foreground">{r.child.patientCode}</span></p><p className="text-xs text-muted-foreground">{r.child.age !== null ? t("{age} y/o", { age: r.child.age }) : t("Age unknown")}</p></div>,
    },
    {
      id: "parent", header: t("Parent"),
      cell: (r) => <div><p className="text-[13px]">{r.parent.name} · {t(RELATIONSHIP[r.relationship])}</p><p className="text-xs text-muted-foreground">{r.parent.email}{r.parent.status !== "ACTIVE" ? ` · ${t("account {status}", { status: t(USER_STATUS_META[r.parent.status as UserStatus]?.label ?? r.parent.status).toLowerCase() })}` : ""}</p></div>,
    },
    { id: "clinician", header: t("Clinician"), hideBelow: "lg", cell: (r) => (r.clinician ? <span className="text-[13px]">{r.clinician.name}</span> : <span className="text-muted-foreground">{t("Not sent yet")}</span>) },
    { id: "status", header: t("Status"), cell: (r) => <StatusBadge value={r.status} meta={STATUS_META} /> },
    { id: "updated", header: t("Updated"), hideBelow: "xl", cell: (r) => <span className="text-[13px]">{formatDateTime(r.updatedAt)}</span> },
    {
      id: "actions", header: "", hideable: false, align: "right",
      cell: (r) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon-sm" aria-label={t("Audit trail")} onClick={() => setAuditOf(r)}><History /></Button>
          <Can permission="family.manage">
            {r.status === "PENDING_REVIEW" && <Button variant="ghost" size="icon-sm" aria-label={t("Send to another clinician")} onClick={() => setReassigning(r)}><Send /></Button>}
            {(r.status === "APPROVED" || r.status === "ACTIVE") && <Button variant="ghost" size="icon-sm" aria-label={t("Suspend")} onClick={() => setStop({ row: r, action: "suspend" })}><Pause /></Button>}
            {r.status !== "REVOKED" && <Button variant="ghost" size="icon-sm" aria-label={t("Revoke")} onClick={() => setStop({ row: r, action: "revoke" })}><Ban /></Button>}
          </Can>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Family access")}
        description={t("Parent accounts and the children they ask to follow. Only the child's clinician approves, grants permissions or reinstates; here you can stop access and route a request to the right clinician.")}
      />
      <StatGrid>
        <StatCard label={t("Waiting for a clinician")} icon={Users} loading={q.isLoading} error={q.error} onRetry={q.refetch} value={formatNumber(by.PENDING_REVIEW ?? 0)} hint={t("Sent, not decided yet")} emphasis={by.PENDING_REVIEW ? "warning" : undefined} />
        <StatCard label={t("Active")} icon={ShieldCheck} loading={q.isLoading} error={q.error} onRetry={q.refetch} value={formatNumber(by.ACTIVE ?? 0)} hint={t("Parent confirmed the access")} emphasis="success" />
        <StatCard label={t("Suspended")} icon={Pause} loading={q.isLoading} error={q.error} onRetry={q.refetch} value={formatNumber(by.SUSPENDED ?? 0)} hint={t("Reversible by the clinician")} />
        <StatCard label={t("Revoked")} icon={Ban} loading={q.isLoading} error={q.error} onRetry={q.refetch} value={formatNumber(by.REVOKED ?? 0)} hint={t("Final")} />
      </StatGrid>
      <Card className="overflow-hidden">
        <FilterBar onReset={list.reset} canReset={list.isFiltered}>
          <SelectFilter label={t("Status")} value={list.filters.status} options={STATUSES.map((s) => ({ value: s, label: t(STATUS_META[s].label) }))} onChange={(v) => list.update({ status: v as FamilyStatus | undefined })} />
        </FilterBar>
        <DataTable columns={columns} rows={q.data?.data} rowKey={(r) => r.id} isLoading={q.isLoading} isFetching={q.isFetching} stale={q.isPlaceholder} error={q.error} onRetry={q.refetch} emptyTitle={t("No family access yet")} emptyDescription={t("Parents create their own account in SynQ Family.")} />
        {q.data && <Pagination page={q.data.meta.page} totalPages={Math.max(1, Math.ceil(q.data.meta.total / q.data.meta.limit))} total={q.data.meta.total} limit={q.data.meta.limit} onPageChange={list.setPage} isFetching={q.isFetching} />}
      </Card>

      <ConfirmDialog
        open={!!stop}
        onOpenChange={(o) => !o && setStop(null)}
        title={stop?.action === "suspend" ? t("Suspend this family access?") : t("Revoke this family access?")}
        description={stop ? t("{parent} loses access to the space of {child} on their next request.", { parent: stop.row.parent.name, child: stop.row.child.firstName ?? t("the child") }) + " " + (stop.action === "revoke" ? t("This is final.") : t("Only the clinician can reinstate it.")) : undefined}
        confirmLabel={stop?.action === "suspend" ? t("Suspend") : t("Revoke")}
        destructive
        reason={{ label: t("Reason (kept in the audit trail and shown to the parent)"), required: true, maxLength: 1000 }}
        isPending={halt.isPending}
        onConfirm={async (reason) => !!stop && !!(await halt.mutate({ ...stop, reason }))}
      />
      {reassigning && <ReassignDialog row={reassigning} onClose={() => setReassigning(null)} />}
      {auditOf && <AuditDialog row={auditOf} onClose={() => setAuditOf(null)} />}
    </div>
  );
}

function ReassignDialog({ row, onClose }: { row: FamilyLinkRow; onClose: () => void }) {
  const t = useT();
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const m = useApiMutation(() => familyApi.reassign(row.id, row.version, email.trim(), reason.trim()), { invalidate: ["family-links"], successMessage: t("Request sent to the other clinician"), onSuccess: onClose });
  return (
    <FormDialog error={m.error} open onOpenChange={(o) => !o && onClose()} title={t("Send to another clinician")} description={t("Only while no clinician has decided. The new clinician reviews it from scratch.")} submitLabel={t("Send")} isPending={m.isPending} canSubmit={email.includes("@") && reason.trim().length >= 3} onSubmit={() => void m.mutate(undefined)}>
      <Field label={t("Clinician email on SynQ")} htmlFor="fam-email"><Input id="fam-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label={t("Reason")} htmlFor="fam-reason"><Input id="fam-reason" value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} /></Field>
    </FormDialog>
  );
}

function AuditDialog({ row, onClose }: { row: FamilyLinkRow; onClose: () => void }) {
  const t = useT();
  const q = useApiQuery(["family-links", "audit", row.id], () => familyApi.audit(row.id));
  const rows: FamilyAuditRow[] = Array.isArray(q.data) ? q.data : q.data?.data ?? [];
  return (
    <FormDialog open onOpenChange={(o) => !o && onClose()} title={t("Audit trail · {code}", { code: row.child.patientCode })} description={t("Append-only. Every family decision and the parent's daily data views.")} submitLabel={t("Close")} canSubmit onSubmit={onClose}>
      {q.isLoading ? <p className="text-sm text-muted-foreground">{t("Loading…")}</p> : rows.length === 0 ? <p className="text-sm text-muted-foreground">{t("No event recorded.")}</p> : (
        <ol className="max-h-[50dvh] space-y-2 overflow-y-auto text-[13px]">
          {rows.map((e) => (
            <li key={e.id} className="rounded-md border p-2">
              <p className="font-medium">{t(EVENT_LABEL[e.event] ?? e.event)}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(e.createdAt)} · {e.actorType}{e.actorRole && e.actorRole !== e.actorType ? ` (${e.actorRole})` : ""}</p>
              {e.reason && <p className="mt-1 text-xs">“{e.reason}”</p>}
            </li>
          ))}
        </ol>
      )}
    </FormDialog>
  );
}
