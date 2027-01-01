"use client";

import { cloneElement, isValidElement, useEffect, useRef, type FormEvent, type ReactElement, type ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { useT } from "@/i18n/I18nProvider";
import { describeApiError } from "@/hooks/admin/use-api-mutation";
import type { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  onSubmit,
  isPending,
  canSubmit = true,
  error,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  submitLabel?: string;
  onSubmit: () => void | Promise<void>;
  isPending?: boolean;
  canSubmit?: boolean;
  /** The last failed save, kept on screen until the next attempt (a toast alone disappears). */
  error?: ApiError | null;
  children: ReactNode;
  className?: string;
}) {
  const t = useT();
  const formRef = useRef<HTMLFormElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  // One refused field: the keyboard goes straight to it. Anything else: to the banner, so it is read first.
  useEffect(() => {
    if (!error) return;
    const frame = requestAnimationFrame(() => {
      const field = error.fieldErrors.length === 1 ? formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]') : null;
      (field ?? bannerRef.current)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [error]);
  const failure = error && !error.isUnauthorized ? describeApiError(error, t) : null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit || isPending) return;
    void onSubmit();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className={cn("sm:max-w-lg", className)}>
        <form method="post" ref={formRef} onSubmit={handleSubmit} className="grid gap-5" noValidate>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <div className="grid gap-4">{children}</div>
          {failure && (
            <div ref={bannerRef} tabIndex={-1} role="alert" className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div>
                <p className="font-medium">{failure.title}</p>
                {failure.description && <p className="mt-0.5 text-destructive/90">{failure.description}</p>}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
              {t("Cancel")}
            </Button>
            <Button type="submit" loading={isPending} disabled={!canSubmit}>
              {submitLabel ?? t("Save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
}) {
  // A refused field says so to assistive technology and points at its reason (the control is the one child).
  const control =
    error && htmlFor && isValidElement(children)
      ? cloneElement(children as ReactElement<Record<string, unknown>>, { "aria-invalid": true, "aria-describedby": `${htmlFor}-error` })
      : children;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {control}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
