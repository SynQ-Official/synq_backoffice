"use client";

import { CalendarOff } from "lucide-react";
import { useT } from "@/i18n/I18nProvider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { psychologistsApi } from "@/lib/api/assignments";
import { emergencyApi } from "@/lib/api/emergency";
import { CLINICIAN_ROLE_LABELS } from "@/lib/constants/status";
import { absenceLabel } from "@/lib/emergency";
import { formatDateTime } from "@/lib/formatters";

const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`.trim();

/**
 * Choose an ACTIVE clinician from the roster instead of typing an identifier. Once one is chosen, their current absence (if
 * any) is shown, so an alert or a patient is not handed to someone who is away: it is a warning, never a block, because the
 * administrator may know better. `exclude` hides clinicians that make no sense here (the current assignee).
 */
export function ClinicianPicker({
  id,
  value,
  onChange,
  exclude = [],
}: {
  id: string;
  value: string;
  onChange: (psychologistId: string) => void;
  exclude?: string[];
}) {
  const t = useT();
  const roster = useApiQuery(["psychologists", "picker", "active", "clinical"], () => psychologistsApi.directory({ limit: 100, status: "ACTIVE", clinical: true }));
  const availability = useApiQuery(["emergency", "availability", value], () => emergencyApi.availability(value), { enabled: !!value, staleTime: 15_000 });
  const clinicians = (roster.data?.data ?? []).filter((c) => c.status === "ACTIVE" && !exclude.includes(c.id));
  const absence = availability.data?.data.current.absence ?? null;

  return (
    <div className="grid gap-2">
      <Select value={value || undefined} onValueChange={onChange} disabled={roster.isLoading}>
        <SelectTrigger id={id} aria-busy={roster.isLoading}>
          <SelectValue placeholder={roster.isLoading ? t("Loading clinicians…") : clinicians.length ? t("Select a clinician") : t("No active clinician available")} />
        </SelectTrigger>
        <SelectContent>
          {clinicians.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {fullName(c)} · {t(CLINICIAN_ROLE_LABELS[c.clinicalRole])}
              {c.clinic ? ` · ${c.clinic.name}` : ""} · {t("{count} active", { count: c.activeCaseload })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {roster.error && <p role="alert" className="text-xs text-destructive">{t("The clinician list could not be loaded. Close this window and try again.")}</p>}
      {absence && (
        <p role="status" className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-xs text-warning ring-1 ring-inset ring-warning-border">
          <CalendarOff className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            {t("{absence} until {date}. They would not receive this in time: prefer someone available.", { absence: absenceLabel(absence.kind, t), date: formatDateTime(absence.endsAt) })}
          </span>
        </p>
      )}
    </div>
  );
}
