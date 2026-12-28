"use client";

import { useT } from "@/i18n/I18nProvider";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormDialog } from "@/components/admin/shared/form-dialog";
import { useApiMutation } from "@/hooks/admin/use-api-mutation";
import { usersApi, type UserUpdateInput } from "@/lib/api/users";
import { LANGUAGE_LABELS, USER_STATUS_META } from "@/lib/constants/status";
import { LANGUAGES, USER_STATUSES, type AdminUser, type Language, type UserStatus } from "@/types/admin";

const REASON_MAX = 300;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ReasonField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const t = useT();
  return (
    <Field
      label={t("Reason")}
      htmlFor="reason"
      hint={t("Required · recorded in the audit log · {length}/{max}", { length: value.length, max: REASON_MAX })}
      error={value.length > REASON_MAX ? t("Maximum {max} characters.", { max: REASON_MAX }) : null}
    >
      <Textarea id="reason" rows={3} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </Field>
  );
}

/** PATCH /users/:id/status — ADMIN, SUPPORT. */
export function UserStatusDialog({
  user,
  open,
  onOpenChange,
}: {
  user: Pick<AdminUser, "id" | "status" | "patientNumber">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const [status, setStatus] = useState<UserStatus>(user.status);
  const [reason, setReason] = useState("");
  const mutation = useApiMutation((input: { status: UserStatus; reason: string }) => usersApi.updateStatus(user.id, input), {
    invalidate: ["users"],
    successMessage: (_r, v) => t("Account status set to {status}", { status: t(USER_STATUS_META[v.status].label).toLowerCase() }),
    onSuccess: () => {
      setReason("");
      onOpenChange(false);
    },
  });
  const valid = status !== user.status && reason.trim().length > 0 && reason.length <= REASON_MAX;

  return (
    <FormDialog error={mutation.error}
      open={open}
      onOpenChange={onOpenChange}
      title={t("Change account status")}
      description={t("{patient} is currently {status}. Blocking or suspending prevents the patient from signing in.", { patient: `SQ-${user.patientNumber}`, status: t(USER_STATUS_META[user.status].label).toLowerCase() })}
      submitLabel={t("Update status")}
      isPending={mutation.isPending}
      canSubmit={valid}
      onSubmit={() => void mutation.mutate({ status, reason: reason.trim() })}
    >
      <Field label={t("New status")} htmlFor="status">
        <Select value={status} onValueChange={(v) => setStatus(v as UserStatus)}>
          <SelectTrigger id="status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {USER_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(USER_STATUS_META[s].label)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <ReasonField value={reason} onChange={setReason} placeholder={t("e.g. Patient requested a temporary suspension by email")} />
    </FormDialog>
  );
}

/** PATCH /users/:id — ADMIN. Only nickname, email, language (status has its own audited flow). */
export function UserEditDialog({
  user,
  open,
  onOpenChange,
}: {
  user: Pick<AdminUser, "id" | "nickname" | "email" | "language" | "patientNumber">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const [nickname, setNickname] = useState(user.nickname);
  const [email, setEmail] = useState(user.email);
  const [language, setLanguage] = useState<Language>(user.language);
  const mutation = useApiMutation((input: UserUpdateInput) => usersApi.update(user.id, input), {
    invalidate: ["users"],
    successMessage: t("Account details updated"),
    onSuccess: () => onOpenChange(false),
  });

  const changes: UserUpdateInput = {};
  if (nickname.trim() !== user.nickname) changes.nickname = nickname.trim();
  if (email.trim() !== user.email) changes.email = email.trim();
  if (language !== user.language) changes.language = language;

  const nicknameError = nickname.trim().length === 0 ? t("Nickname is required.") : nickname.trim().length > 50 ? t("Maximum {max} characters.", { max: 50 }) : null;
  const emailError = !EMAIL_RE.test(email.trim()) ? t("Enter a valid email address.") : null;
  const valid = Object.keys(changes).length > 0 && !nicknameError && !emailError;

  return (
    <FormDialog error={mutation.error}
      open={open}
      onOpenChange={onOpenChange}
      title={t("Edit account details")}
      description={t("Account fields for {patient}. Clinical fields are written by Mira and clinicians only.", { patient: `SQ-${user.patientNumber}` })}
      isPending={mutation.isPending}
      canSubmit={valid}
      onSubmit={() => void mutation.mutate(changes)}
    >
      <Field label={t("Nickname")} htmlFor="nickname" error={nicknameError}>
        <Input id="nickname" value={nickname} maxLength={50} onChange={(e) => setNickname(e.target.value)} />
      </Field>
      <Field label={t("Email")} htmlFor="email" error={emailError}>
        <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label={t("Language")} htmlFor="language">
        <Select value={language} onValueChange={(v) => setLanguage(v as Language)}>
          <SelectTrigger id="language">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LANGUAGES.map((l) => (
              <SelectItem key={l} value={l}>
                {t(LANGUAGE_LABELS[l])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </FormDialog>
  );
}
