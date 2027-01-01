"use client";

import type { T } from "@/i18n/translate";
import { msg } from "@/i18n/translate";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormDialog } from "@/components/admin/shared/form-dialog";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { parentLibraryApi } from "@/lib/api/operations";
import { cn } from "@/lib/utils";
import {
  PARENT_LIBRARY_CONDITIONS,
  PARENT_LIBRARY_KINDS,
  type ParentLibraryCondition,
  type ParentLibraryInput,
  type ParentLibraryItem,
  type ParentLibraryKind,
} from "@/types/admin";
import { useT } from "@/i18n/I18nProvider";

export const KIND_LABEL: Record<ParentLibraryKind, string> = {
  ACTION: msg("Action"),
  VIDEO: msg("Video"),
  ACTIVITY: msg("Activity"),
  ROOM: msg("Room"),
  DOCUMENT: msg("Document"),
  LINK: msg("Link"),
  SCRIPT: msg("Crisis script"),
};

export const CONDITION_LABEL: Record<ParentLibraryCondition, string> = {
  ADHD: msg("ADHD"),
  BIPOLAR: msg("Bipolar"),
  PSYCHOSIS: msg("Psychosis"),
};

const TITLE_MAX = 200;
const SUMMARY_MAX = 2000;
const TAGS_MAX = 12;
export const URL_REQUIRED_KINDS: ReadonlySet<ParentLibraryKind> = new Set(["VIDEO", "DOCUMENT", "LINK"]);
const URL_MAX = 2048;
const ALL_TRACKS = "__all";

interface Draft {
  kind: ParentLibraryKind;
  condition: ParentLibraryCondition | null;
  tags: string[];
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  url: string;
}

const EMPTY: Draft = { kind: "ACTION", condition: null, tags: [], titleEn: "", titleAr: "", summaryEn: "", summaryAr: "", url: "" };

function unchanged(item: ParentLibraryItem, input: ParentLibraryInput): boolean {
  return (
    item.kind === input.kind &&
    (item.condition ?? null) === (input.condition ?? null) &&
    item.titleEn === input.titleEn &&
    item.titleAr === input.titleAr &&
    item.summaryEn === input.summaryEn &&
    item.summaryAr === input.summaryAr &&
    (item.url ?? null) === (input.url ?? null) &&
    item.tags.length === input.tags.length &&
    item.tags.every((tag) => input.tags.includes(tag))
  );
}

function textError(value: string, max: number, label: string, t: T): string | null {
  const length = value.trim().length;
  if (length === 0) return t("{field} is required.", { field: label });
  return length > max ? t("Maximum {max} characters.", { max }) : null;
}

export function ParentLibraryItemDialog({
  item,
  tags,
  open,
  onOpenChange,
}: {
  item?: ParentLibraryItem;
  tags: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const editing = !!item;
  // Mounted with a key per item so the draft always starts from the right record.
  const [draft, setDraft] = useState<Draft>(() =>
    item
      ? {
          kind: item.kind,
          condition: item.condition,
          tags: item.tags,
          titleEn: item.titleEn,
          titleAr: item.titleAr,
          summaryEn: item.summaryEn,
          summaryAr: item.summaryAr,
          url: item.url ?? "",
        }
      : EMPTY,
  );
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const wasApproved = item?.status === "APPROVED";

  const mutation = useApiMutation(
    (input: ParentLibraryInput) => (item ? parentLibraryApi.update(item.id, input) : parentLibraryApi.create(input)),
    {
      invalidate: ["parent-library"],
      successMessage: (result) =>
        !editing
          ? t("Library item created")
          : wasApproved && result.data.status === "DRAFT"
            ? t("Saved. The item is back in draft for clinical re-review.")
            : t("Library item saved"),
      onSuccess: () => onOpenChange(false),
    },
  );

  const url = draft.url.trim();
  const errors = {
    titleEn: textError(draft.titleEn, TITLE_MAX, t("English title"), t),
    titleAr: textError(draft.titleAr, TITLE_MAX, t("Arabic title"), t),
    summaryEn: textError(draft.summaryEn, SUMMARY_MAX, t("English summary"), t),
    summaryAr: textError(draft.summaryAr, SUMMARY_MAX, t("Arabic summary"), t),
    url: url && !url.startsWith("https://") ? t("The URL must start with https://.") : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const urlRequired = URL_REQUIRED_KINDS.has(draft.kind);

  const toggleTag = (tag: string) =>
    set("tags", draft.tags.includes(tag) ? draft.tags.filter((other) => other !== tag) : [...draft.tags, tag]);

  const submit = () => {
    if (!valid) return;
    const input: ParentLibraryInput = {
      kind: draft.kind,
      condition: draft.condition,
      tags: draft.tags,
      titleEn: draft.titleEn.trim(),
      titleAr: draft.titleAr.trim(),
      summaryEn: draft.summaryEn.trim(),
      summaryAr: draft.summaryAr.trim(),
      ...(editing ? { url: url || null } : url ? { url } : {}),
    };
    if (item && unchanged(item, input)) {
      onOpenChange(false);
      return;
    }
    void mutation.mutate(input);
  };

  return (
    <FormDialog error={mutation.error}
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? t("Edit {title}", { title: item.titleEn }) : t("New library item")}
      description={t("Parent-facing content for one care track. Approval is a clinical decision and needs a clinical reviewer.")}
      submitLabel={editing ? t("Save changes") : t("Create draft")}
      isPending={mutation.isPending}
      canSubmit={valid}
      onSubmit={submit}
    >
      {wasApproved && (
        <p role="note" className="rounded-lg border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[13px] text-warning">
          {t("Saving sends this approved item back to draft for clinical re-review.")}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Kind")} htmlFor="pl-kind">
          <Select value={draft.kind} onValueChange={(v) => set("kind", v as ParentLibraryKind)}>
            <SelectTrigger id="pl-kind">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PARENT_LIBRARY_KINDS.map((kind) => (
                <SelectItem key={kind} value={kind}>
                  {t(KIND_LABEL[kind])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t("Care track")} htmlFor="pl-condition">
          <Select
            value={draft.condition ?? ALL_TRACKS}
            onValueChange={(v) => set("condition", v === ALL_TRACKS ? null : (v as ParentLibraryCondition))}
          >
            <SelectTrigger id="pl-condition">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_TRACKS}>{t("All tracks")}</SelectItem>
              {PARENT_LIBRARY_CONDITIONS.map((condition) => (
                <SelectItem key={condition} value={condition}>
                  {t(CONDITION_LABEL[condition])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <div className="grid gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label id="pl-tags-label">{t("Tags")}</Label>
          <span className="text-xs tabular-nums text-muted-foreground">
            {draft.tags.length}/{TAGS_MAX}
          </span>
        </div>
        {tags.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("No tags defined yet.")}</p>
        ) : (
          <div role="group" aria-labelledby="pl-tags-label" className="flex flex-wrap gap-1.5">
            {tags.map((tag) => {
              const selected = draft.tags.includes(tag);
              const blocked = !selected && draft.tags.length >= TAGS_MAX;
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={selected}
                  disabled={blocked}
                  onClick={() => toggleTag(tag)}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-40",
                    selected ? "border-primary bg-primary-soft text-primary" : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <Field label={t("English title")} htmlFor="pl-title-en" error={errors.titleEn}>
        <Input id="pl-title-en" value={draft.titleEn} maxLength={TITLE_MAX} onChange={(e) => set("titleEn", e.target.value)} />
      </Field>
      <Field label={t("Arabic title")} htmlFor="pl-title-ar" error={errors.titleAr}>
        <Input id="pl-title-ar" dir="rtl" lang="ar" value={draft.titleAr} maxLength={TITLE_MAX} onChange={(e) => set("titleAr", e.target.value)} />
      </Field>
      <Field label={t("English summary")} htmlFor="pl-summary-en" error={errors.summaryEn} hint={`${draft.summaryEn.length}/${SUMMARY_MAX}`}>
        <Textarea id="pl-summary-en" rows={4} value={draft.summaryEn} maxLength={SUMMARY_MAX} onChange={(e) => set("summaryEn", e.target.value)} />
      </Field>
      <Field label={t("Arabic summary")} htmlFor="pl-summary-ar" error={errors.summaryAr} hint={`${draft.summaryAr.length}/${SUMMARY_MAX}`}>
        <Textarea id="pl-summary-ar" dir="rtl" lang="ar" rows={4} value={draft.summaryAr} maxLength={SUMMARY_MAX} onChange={(e) => set("summaryAr", e.target.value)} />
      </Field>
      <Field
        label={urlRequired ? t("URL *") : "URL"}
        htmlFor="pl-url"
        error={errors.url}
        hint={urlRequired ? t("Required before approval. https:// only.") : t("Optional. https:// only.")}
      >
        <Input
          id="pl-url"
          type="url"
          inputMode="url"
          placeholder="https://"
          value={draft.url}
          maxLength={URL_MAX}
          aria-required={urlRequired || undefined}
          onChange={(e) => set("url", e.target.value)}
        />
      </Field>
    </FormDialog>
  );
}
