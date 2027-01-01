"use client";

import type { T } from "@/i18n/translate";
import { msg } from "@/i18n/translate";
import type { ReactNode } from "react";
import { Archive, CircleCheck, RotateCcw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/admin/shared/status-badge";
import type { StatusMeta } from "@/lib/constants/status";
import type { ParentLibraryItem, ParentLibraryStatus } from "@/types/admin";
import { CONDITION_LABEL, KIND_LABEL, URL_REQUIRED_KINDS } from "./parent-library-item-dialog";
import { useT } from "@/i18n/I18nProvider";

export const STATUS_META: Record<ParentLibraryStatus, StatusMeta> = {
  DRAFT: { label: msg("Draft"), tone: "neutral" },
  APPROVED: { label: msg("Approved"), tone: "success" },
  ARCHIVED: { label: msg("Archived"), tone: "outline" },
};

export type ParentLibraryAction = "APPROVE" | "BACK_TO_DRAFT" | "ARCHIVE" | "RESTORE";

export const ACTION_META: Record<
  ParentLibraryAction,
  { status: ParentLibraryStatus; button: string; icon: typeof CircleCheck; title: string; description: string; success: string; destructive?: boolean }
> = {
  APPROVE: {
    status: "APPROVED",
    button: msg("Approve"),
    icon: CircleCheck,
    title: msg("Approve this item?"),
    description: msg("Approved items are published to the parent library."),
    success: msg("Item approved"),
  },
  BACK_TO_DRAFT: {
    status: "DRAFT",
    button: msg("Back to draft"),
    icon: Undo2,
    title: msg("Send this item back to draft?"),
    description: msg("It leaves the published library until it is approved again."),
    success: msg("Item sent back to draft"),
  },
  ARCHIVE: {
    status: "ARCHIVED",
    button: msg("Archive"),
    icon: Archive,
    title: msg("Archive this item?"),
    description: msg("Archived items cannot be edited. They can only be restored to draft."),
    success: msg("Item archived"),
    destructive: true,
  },
  RESTORE: {
    status: "DRAFT",
    button: msg("Restore to draft"),
    icon: RotateCcw,
    title: msg("Restore this item to draft?"),
    description: msg("It returns to the editable drafts and needs approval again."),
    success: msg("Item restored to draft"),
  },
};

export const ACTIONS_FOR: Record<ParentLibraryStatus, ParentLibraryAction[]> = {
  DRAFT: ["APPROVE", "ARCHIVE"],
  APPROVED: ["BACK_TO_DRAFT", "ARCHIVE"],
  ARCHIVED: ["RESTORE"],
};

/** Visible reason a clinical approval cannot be sent yet, or null when approval is allowed. */
export function approvalBlockReason(item: ParentLibraryItem, t: T): string | null {
  return URL_REQUIRED_KINDS.has(item.kind) && !item.url ? t("Add a URL before approving a {kind}.", { kind: t(KIND_LABEL[item.kind]).toLowerCase() }) : null;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-[13px] break-words">{children}</dd>
    </div>
  );
}

export function ParentLibraryDetailDialog({
  item,
  canApprove,
  onAction,
  onOpenChange,
}: {
  item: ParentLibraryItem;
  canApprove: boolean;
  onAction: (action: ParentLibraryAction) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const blocked = approvalBlockReason(item, t);
  const actions = canApprove ? ACTIONS_FOR[item.status] : [];

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{item.titleEn}</DialogTitle>
          <DialogDescription>{t("Read-only review. Edit the item from the list.")}</DialogDescription>
        </DialogHeader>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label={t("Status")}>
            <StatusBadge value={item.status} meta={STATUS_META} />
          </Detail>
          <Detail label={t("Kind")}>{t(KIND_LABEL[item.kind])}</Detail>
          <Detail label={t("Care track")}>{item.condition ? t(CONDITION_LABEL[item.condition]) : t("All tracks")}</Detail>
          <Detail label={t("Tags")}>{item.tags.length ? item.tags.join(", ") : t("None")}</Detail>
          <Detail label={t("English title")}>{item.titleEn}</Detail>
          <Detail label={t("Arabic title")}>
            <span dir="rtl" lang="ar">{item.titleAr}</span>
          </Detail>
          <Detail label={t("English summary")}>
            <span className="whitespace-pre-line">{item.summaryEn}</span>
          </Detail>
          <Detail label={t("Arabic summary")}>
            <span dir="rtl" lang="ar" className="whitespace-pre-line">{item.summaryAr}</span>
          </Detail>
          <div className="sm:col-span-2">
            <Detail label="URL">
              {!item.url ? (
                <span className="text-muted-foreground">{t("No URL")}</span>
              ) : item.url.startsWith("https://") ? (
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
                  {item.url}
                </a>
              ) : (
                <span>{item.url}</span>
              )}
            </Detail>
          </div>
        </dl>
        {blocked && actions.includes("APPROVE") && (
          <p role="note" className="rounded-lg border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[13px] text-warning">
            {blocked}
          </p>
        )}
        <DialogFooter>
          {actions.map((action) => {
            const meta = ACTION_META[action];
            const Icon = meta.icon;
            const disabled = action === "APPROVE" && !!blocked;
            return (
              <Button
                key={action}
                variant={meta.destructive ? "destructive" : "outline"}
                disabled={disabled}
                title={disabled ? blocked ?? undefined : undefined}
                onClick={() => onAction(action)}
              >
                <Icon />
                {t(meta.button)}
              </Button>
            );
          })}
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("Close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
