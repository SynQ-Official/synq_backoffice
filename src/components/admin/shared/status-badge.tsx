import { AlertOctagon, AlertTriangle, CircleCheck, CircleDot, Clock, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/I18nProvider";
import { EMPTY, humanize } from "@/lib/formatters";
import { RISK_META, type StatusMeta } from "@/lib/constants/status";
import type { RiskLevel } from "@/types/admin";

/** Generic enum badge driven by a meta map (label + tone). */
export function StatusBadge<K extends string>({
  value,
  meta,
  className,
}: {
  value: K | null | undefined;
  meta: Record<K, StatusMeta>;
  className?: string;
}) {
  const t = useT();
  if (!value) return <span className="text-muted-foreground">{EMPTY}</span>;
  const entry = meta[value] ?? { label: humanize(value), tone: "neutral" as const };
  return (
    <Badge tone={entry.tone} className={className}>
      {t(entry.label)}
    </Badge>
  );
}

const RISK_ICONS = {
  LOW: CircleCheck,
  MODERATE: CircleDot,
  HIGH: AlertTriangle,
  CRITICAL: AlertOctagon,
} as const;

/** Risk level: colour + icon + label, so severity never relies on colour alone. */
export function RiskBadge({ level, className }: { level: RiskLevel | null | undefined; className?: string }) {
  const t = useT();
  if (!level) return <span className="text-xs text-muted-foreground">{t("Not assessed")}</span>;
  const meta = RISK_META[level];
  const Icon = RISK_ICONS[level];
  return (
    <Badge tone={meta.tone} className={className}>
      <Icon aria-hidden />
      {t(meta.label)}
    </Badge>
  );
}

/** SLA indicator for crisis events and clinical alerts. */
export function SlaBadge({ breached, deadlineLabel }: { breached: boolean; deadlineLabel?: string | null }) {
  const t = useT();
  if (breached) {
    return (
      <Badge tone="danger">
        <ShieldAlert aria-hidden />
        {t("SLA breached")}
      </Badge>
    );
  }
  if (deadlineLabel) {
    return (
      <Badge tone="outline">
        <Clock aria-hidden />
        {deadlineLabel}
      </Badge>
    );
  }
  return (
    <Badge tone="outline">
      <CircleCheck aria-hidden />
      {t("Within SLA")}
    </Badge>
  );
}

export function BooleanBadge({ value, trueLabel, falseLabel }: { value: boolean; trueLabel?: string; falseLabel?: string }) {
  const t = useT();
  return <Badge tone={value ? "success" : "neutral"}>{value ? (trueLabel ?? t("Yes")) : (falseLabel ?? t("No"))}</Badge>;
}
