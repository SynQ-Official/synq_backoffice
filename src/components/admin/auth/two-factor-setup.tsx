"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Check, Copy, Download, KeyRound, ScanLine, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/i18n/I18nProvider";
import { msg } from "@/i18n/translate";
import { authApi, AuthError } from "@/lib/api/auth";
import { errorText } from "@/lib/api/client";
import type { AdminPrincipal, TwoFactorEnrollment } from "@/types/admin";
import { CopyableId } from "@/components/admin/shared/detail";
import { OtpField } from "./otp-field";
import { StepIndicator } from "./auth-layout";

/**
 * TOTP enrolment wizard: POST /auth/admin/2fa/enable (QR + secret), then
 * /auth/admin/2fa/confirm with a code. The backend issues single-use
 * recovery codes exactly once with the confirm response — they must be
 * saved before the wizard can be closed.
 */
export function TwoFactorSetup({
  onComplete,
  onCancel,
}: {
  onComplete: (user: AdminPrincipal | null) => void;
  onCancel?: () => void;
}) {
  const t = useT();
  const [wizardStep, setWizardStep] = useState(0);
  const [enrollment, setEnrollment] = useState<TwoFactorEnrollment | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [password, setPassword] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [confirmedUser, setConfirmedUser] = useState<AdminPrincipal | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);

  const start = (event: FormEvent) => {
    event.preventDefault();
    setLoadError(null);
    authApi
      .enable2fa(password)
      .then(setEnrollment)
      .catch((e: AuthError) => setLoadError(e.message));
  };

  const confirm = async (token: string) => {
    if (token.length !== 6 || pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await authApi.confirm2fa(token);
      if (result.status !== "authenticated") {
        onComplete(null);
        return;
      }
      setConfirmedUser(result.user);
      setBackupCodes(result.backup_codes ?? []);
      setWizardStep(2);
      toast.success(t("Authenticator verified — save your recovery codes to finish."));
    } catch (e) {
      setError((e as AuthError).message);
      setCode("");
    } finally {
      setPending(false);
    }
  };

  const copyAll = async () => {
    if (!backupCodes?.length) return;
    try {
      await navigator.clipboard.writeText(backupCodes.join("\n"));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1500);
    } catch {
      toast.error(t("Could not copy — select the codes manually."));
    }
  };

  const download = () => {
    if (!backupCodes?.length) return;
    const body = [
      t("SynQ Admin — two-factor recovery codes"),
      t("Each code works once, in place of the authenticator code. Store them somewhere safe."),
      "",
      ...backupCodes,
      "",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "synq-recovery-codes.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  // The current password first, even with an open session.
  if (!enrollment) {
    return (
      <form method="post" onSubmit={start} className="space-y-4">
        {loadError && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive-border bg-destructive-soft px-3 py-2.5 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {errorText(loadError, t)}
          </p>
        )}
        <label className="block space-y-1 text-sm">
          <span>{t("Password")}</span>
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2" />
        </label>
        <div className="flex gap-2">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              {t("Back")}
            </Button>
          )}
          <Button type="submit" disabled={!password}>{t("Continue")}</Button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-primary/10 bg-gradient-to-r from-primary-soft/70 via-background to-brand-gold/10 p-3 shadow-[0_12px_30px_-18px_rgba(14,165,233,0.8)]">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-background/80 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-primary">
            <ShieldCheck className="size-3.5" aria-hidden />
            {t("Protected access")}
          </div>
          <div className="text-right text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            TOTP
          </div>
        </div>
      </div>

      <StepIndicator current={wizardStep} steps={[t("Scan QR"), t("Verify code"), t("Save backup codes")]} />

      {wizardStep === 0 && (
        <div className="space-y-4">
          <div className="space-y-2 rounded-2xl border border-border bg-gradient-to-br from-muted/40 to-background p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              <span className="grid size-7 place-items-center rounded-lg bg-primary-soft text-primary ring-1 ring-primary/15">
                <ScanLine className="size-4" aria-hidden />
              </span>
              {t("Scan this QR code with your authenticator app")}
            </p>
            <p className="text-[13px] leading-relaxed text-muted-foreground">{t("Google Authenticator, 1Password, Apple Passwords — any TOTP app works.")}</p>
          </div>

          <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-[0_18px_36px_-26px_rgba(15,23,42,0.8)] sm:flex-row sm:items-center">
            <div className="flex items-center justify-center rounded-2xl border border-border bg-gradient-to-br from-white via-slate-50 to-slate-100 p-2 shadow-inner">
              {enrollment ? (
                // Data URL generated by the backend (qrcode.toDataURL); not a remote image.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={enrollment.qr_code} alt={t("Two-factor authentication QR code")} className="size-32 shrink-0 rounded-xl bg-white p-1.5 shadow-sm" />
              ) : (
                <Skeleton className="size-32 shrink-0 rounded-xl" />
              )}
            </div>

            <div className="min-w-0 w-full flex-1 space-y-2 text-center sm:text-left">
              <p className="flex items-center justify-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground sm:justify-start">
                <KeyRound className="size-3.5" />
                {t("Manual setup")}
              </p>
              <div className="rounded-xl border border-dashed border-primary/15 bg-primary-soft/35 px-3 py-2.5 text-left">
                {enrollment ? <div className="break-all text-[12px] font-medium tracking-[0.08em] text-foreground [&_span]:whitespace-normal [&_span]:break-all [&_span]:[overflow:visible]"><CopyableId value={enrollment.secret} /></div> : <Skeleton className="h-4 w-40" />}
              </div>
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            {onCancel && (
              <Button variant="outline" onClick={onCancel} className="flex-1 h-11">
                {t("Cancel")}
              </Button>
            )}
            <Button onClick={() => setWizardStep(1)} disabled={!enrollment} className="flex-1 h-11">
              {t("Continue")}
            </Button>
          </div>
        </div>
      )}

      {wizardStep === 1 && (
        <div className="space-y-4">
          <div className="space-y-2 rounded-2xl border border-border bg-gradient-to-br from-primary-soft/30 via-background to-background p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              <span className="grid size-7 place-items-center rounded-lg bg-primary-soft text-primary ring-1 ring-primary/15">
                <Smartphone className="size-4" aria-hidden />
              </span>
              {t("Enter the 6-digit code from your authenticator app")}
            </p>
            <p className="text-[13px] leading-relaxed text-muted-foreground">{t("Codes rotate every 30 seconds — any current code works.")}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-3 shadow-[0_12px_25px_-24px_rgba(15,23,42,0.85)]">
            <OtpField value={code} onChange={setCode} onComplete={confirm} disabled={!enrollment || pending} />
          </div>
          {error && (
            <p role="alert" className="text-center text-sm text-destructive">
              {errorText(error, t)}
            </p>
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setWizardStep(0)} disabled={pending} className="flex-1 h-11">
              {t("Back")}
            </Button>
            <Button onClick={() => confirm(code)} loading={pending} disabled={code.length !== 6 || !enrollment} className="flex-1 h-11">
              {t("Verify and continue")}
            </Button>
          </div>
        </div>
      )}

      {wizardStep === 2 && (
        <div className="space-y-4">
          <div className="space-y-2 rounded-2xl border border-border bg-gradient-to-br from-emerald-500/5 via-background to-primary-soft/20 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              <span className="grid size-7 place-items-center rounded-lg bg-primary-soft text-primary ring-1 ring-primary/15">
                <ShieldCheck className="size-4" aria-hidden />
              </span>
              {t("Save your recovery codes")}
            </p>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              {t("Each code signs you in once if you lose your authenticator. They are shown")} <strong>{t("only now")}</strong> {t("— we store hashes, never the codes themselves.")}
            </p>
          </div>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-2" aria-label={t("Recovery codes")}>
            {(backupCodes ?? []).map((c) => (
              <li
                key={c}
                className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-center font-mono text-[13px] font-semibold tracking-[0.22em] text-foreground shadow-sm"
              >
                {c}
              </li>
            ))}
          </ol>
          <div className="flex gap-2">
            <Button variant="outline" onClick={copyAll} disabled={!backupCodes?.length} className="flex-1 h-11">
              {copiedAll ? <Check className="text-success" /> : <Copy />}
              {copiedAll ? t("Copied!") : t("Copy all")}
            </Button>
            <Button variant="outline" onClick={download} disabled={!backupCodes?.length} className="flex-1 h-11">
              <Download />
              {t("Download (.txt)")}
            </Button>
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-background px-3 py-2.5 text-[13px] leading-relaxed text-muted-foreground transition-colors has-checked:border-primary/40 has-checked:bg-primary-soft/50 has-checked:text-foreground">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary"
            />
            <span>{t("I stored these codes somewhere safe. I understand they will never be shown again.")}</span>
          </label>
          <Button onClick={() => onComplete(confirmedUser)} disabled={!acknowledged} className="w-full h-11">
            {t("Done — finish setup")}
          </Button>
        </div>
      )}
    </div>
  );
}
