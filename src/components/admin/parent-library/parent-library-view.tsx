"use client";

import { useState } from "react";
import { Eye, PencilLine, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/admin/shared/confirm-dialog";
import { DataTable, type Column } from "@/components/admin/shared/data-table";
import { FilterBar, SearchInput, SelectFilter, optionsFrom } from "@/components/admin/shared/filters";
import { PageHeader } from "@/components/admin/shared/page-header";
import { Can } from "@/components/admin/shared/permission";
import { StatusBadge } from "@/components/admin/shared/status-badge";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { parentLibraryApi } from "@/lib/api/operations";
import { EMPTY, formatDate } from "@/lib/formatters";
import {
  PARENT_LIBRARY_KINDS,
  PARENT_LIBRARY_STATUSES,
  type ParentLibraryFilters,
  type ParentLibraryItem,
  type ParentLibraryStatus,
} from "@/types/admin";
import { CONDITION_LABEL, KIND_LABEL, ParentLibraryItemDialog } from "./parent-library-item-dialog";
import {
  ACTION_META,
  ACTIONS_FOR,
  STATUS_META,
  ParentLibraryDetailDialog,
  approvalBlockReason,
  type ParentLibraryAction,
} from "./parent-library-detail-dialog";
import { useT } from "@/i18n/I18nProvider";

interface Transition {
  item: ParentLibraryItem;
  action: ParentLibraryAction;
}

export function ParentLibraryView() {
  const t = useT();
  const [filters, setFilters] = useState<ParentLibraryFilters>({});
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ParentLibraryItem | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [transitioning, setTransitioning] = useState<Transition | null>(null);
  const q = useApiQuery(["parent-library", filters], () => parentLibraryApi.list(filters), { keepPrevious: true });
  const transition = useApiMutation(
    ({ item, action }: Transition) => parentLibraryApi.setStatus(item.id, ACTION_META[action].status, item.updatedAt),
    {
      invalidate: ["parent-library"],
      successMessage: (_result, vars) => t(ACTION_META[vars.action].success),
      // 409: the item changed since it was loaded. The server message is shown; the list is refreshed.
      onError: (error) => {
        if (error.isConflict) void q.refetch();
      },
    },
  );

  const items = q.data?.data;
  const meta = q.data?.meta;
  const tags = meta?.tags ?? [];
  const canReset = !!(filters.status || filters.kind || filters.q);
  const viewing = items?.find((item) => item.id === viewingId) ?? null;

  const requestAction = (item: ParentLibraryItem, action: ParentLibraryAction) => {
    setViewingId(null);
    setTransitioning({ item, action });
  };

  const columns: Column<ParentLibraryItem>[] = [
    {
      id: "title",
      header: t("Title"),
      hideable: false,
      cell: (item) => (
        <div className="min-w-0 max-w-sm">
          <p className="truncate font-medium">{item.titleEn}</p>
          <p dir="rtl" lang="ar" className="truncate text-xs text-muted-foreground">
            {item.titleAr}
          </p>
        </div>
      ),
    },
    { id: "kind", header: t("Kind"), hideBelow: "md", cell: (item) => <span className="text-[13px]">{t(KIND_LABEL[item.kind])}</span> },
    {
      id: "condition",
      header: t("Care track"),
      hideBelow: "lg",
      cell: (item) => <span className="text-[13px]">{item.condition ? t(CONDITION_LABEL[item.condition]) : t("All tracks")}</span>,
    },
    {
      id: "tags",
      header: t("Tags"),
      hideBelow: "xl",
      cell: (item) =>
        item.tags.length === 0 ? (
          <span className="text-muted-foreground">{EMPTY}</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {item.tags.map((tag) => (
              <Badge key={tag} tone="outline">
                {tag}
              </Badge>
            ))}
          </div>
        ),
    },
    { id: "status", header: t("Status"), cell: (item) => <StatusBadge value={item.status} meta={STATUS_META} /> },
    { id: "updated", header: t("Updated"), hideBelow: "lg", cell: (item) => <span className="text-[13px]">{formatDate(item.updatedAt)}</span> },
    {
      id: "actions",
      header: "",
      hideable: false,
      align: "right",
      cell: (item) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon-sm" aria-label={t("View {title}", { title: item.titleEn })} onClick={() => setViewingId(item.id)}>
            <Eye />
          </Button>
          <Can permission="parent-library.manage">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("Edit {title}", { title: item.titleEn })}
              title={item.status === "ARCHIVED" ? t("Archived items cannot be edited") : undefined}
              disabled={item.status === "ARCHIVED"}
              onClick={() => setEditing(item)}
            >
              <PencilLine />
            </Button>
            {meta?.canApprove &&
              ACTIONS_FOR[item.status].map((action) => {
                const copy = ACTION_META[action];
                const Icon = copy.icon;
                const blocked = action === "APPROVE" ? approvalBlockReason(item, t) : null;
                return (
                  <Button
                    key={action}
                    variant="ghost"
                    size="sm"
                    className={copy.destructive ? "text-muted-foreground hover:text-destructive" : undefined}
                    aria-label={`${t(copy.button)} ${item.titleEn}`}
                    disabled={!!blocked}
                    title={blocked ?? undefined}
                    onClick={() => requestAction(item, action)}
                  >
                    <Icon />
                    {t(copy.button)}
                  </Button>
                );
              })}
          </Can>
        </div>
      ),
    },
  ];

  const copy = transitioning ? ACTION_META[transitioning.action] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Parent library")}
        description={t("Actions, videos, activities, rooms, documents and links offered to parents, per care track. Approval is a clinical decision.")}
        actions={
          <Can permission="parent-library.manage">
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> {t("New item")}
            </Button>
          </Can>
        }
      />

      <Card className="overflow-hidden">
        <FilterBar onReset={() => setFilters({})} canReset={canReset}>
          <SearchInput
            value={filters.q ?? ""}
            placeholder={t("Search titles and summaries")}
            maxLength={100}
            onChange={(value) => setFilters((f) => ({ ...f, q: value || undefined }))}
          />
          <SelectFilter
            label={t("Status")}
            value={filters.status}
            options={optionsFrom(PARENT_LIBRARY_STATUSES, STATUS_META)}
            onChange={(value) => setFilters((f) => ({ ...f, status: value as ParentLibraryStatus | undefined }))}
          />
          <SelectFilter
            label={t("Kind")}
            value={filters.kind}
            options={optionsFrom(PARENT_LIBRARY_KINDS, KIND_LABEL)}
            onChange={(value) => setFilters((f) => ({ ...f, kind: value as ParentLibraryFilters["kind"] }))}
          />
        </FilterBar>
        {meta && !meta.canApprove && (
          <p className="border-b px-5 py-2 text-xs text-muted-foreground">{t("Clinical validation is done by a clinical reviewer.")}</p>
        )}
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(item) => item.id}
          isLoading={q.isLoading}
          isFetching={q.isFetching}
          stale={q.isPlaceholder}
          error={q.error}
          onRetry={q.refetch}
          emptyTitle={t("No library items")}
          emptyDescription={t("Adjust the filters or create the first item.")}
        />
      </Card>

      {creating && <ParentLibraryItemDialog key="new" tags={tags} open onOpenChange={(o) => !o && setCreating(false)} />}
      {editing && (
        <ParentLibraryItemDialog key={editing.id} item={editing} tags={tags} open onOpenChange={(o) => !o && setEditing(null)} />
      )}
      {viewing && (
        <ParentLibraryDetailDialog
          item={viewing}
          canApprove={!!meta?.canApprove}
          onAction={(action) => requestAction(viewing, action)}
          onOpenChange={(o) => !o && setViewingId(null)}
        />
      )}
      <ConfirmDialog
        open={!!transitioning}
        onOpenChange={(o) => !o && setTransitioning(null)}
        title={copy ? t(copy.title) : ""}
        description={copy ? t(copy.description) : undefined}
        confirmLabel={copy ? t(copy.button) : undefined}
        destructive={copy?.destructive}
        isPending={transition.isPending}
        onConfirm={async () => {
          if (transitioning) await transition.mutate(transitioning);
          return true;
        }}
      />
    </div>
  );
}
