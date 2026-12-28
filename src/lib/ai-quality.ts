import { msg } from "../i18n/translate.ts";

/** AI Quality Center (Lumina P2.08): types and pure display helpers. English only. */

export type LuminaSurface = "CHECKIN" | "ACTIVITY" | "JOURNAL_SYNTHESIS" | "INSIGHT";

export interface SurfaceStats {
  total: number;
  fallback: number;
  safetyYield: number;
  fallbackRate: number | null;
  safetyYieldRate: number | null;
}

export interface AiQualityOverview {
  days: number;
  ruleSetVersion: string;
  engines: {
    status: string;
    warnings?: string[];
    agents?: Record<string, { health?: { ok?: boolean; latencyMs?: number }; ready?: { ok?: boolean }; version?: { body?: { contract_version?: string; version?: string } }; breaker?: { open?: boolean; failures?: number } }>;
  };
  decisions: { total: number; surfaces: Partial<Record<LuminaSurface, SurfaceStats>> };
  engineLatency: { engine: string | null; calls: number; avgLatencyMs: number | null; avgConfidence: number | null }[];
  patientFeedback: { subject: "ACTIVITY" | "CHECKIN"; ratings: number; avgUsefulness: number | null }[];
  clinicalUtility: { ratings: number; usefulRate: number | null; incorrectRate: number | null; byRating: Record<string, number> };
  ambienceFeedback: Record<string, number>;
  disabledRules: number;
}

export interface LuminaRuleRow {
  id: string;
  kind: "safety" | "enrichment";
  surface: "ALL" | "ACTIVITY" | "CHECKIN";
  description: string;
  locked: boolean;
  enabled: boolean;
  reason: string | null;
  updatedAt: string | null;
}

export interface DecisionRow {
  id: string;
  surface: LuminaSurface;
  mode: "NORMAL" | "SAFETY_YIELD";
  ruleSetVersion: string;
  engine: string | null;
  engineVersion: string | null;
  contractVersion: string | null;
  engineRuleVersion: string | null;
  reasons: string[];
  fallback: boolean;
  fallbackReason: string | null;
  latencyMs: number | null;
  confidence: number | null;
  createdAt: string;
}

export const SURFACE_LABEL: Record<LuminaSurface, string> = {
  CHECKIN: msg("Smart check-in"),
  ACTIVITY: msg("Lumina activities"),
  JOURNAL_SYNTHESIS: msg("Journal synthesis"),
  INSIGHT: msg("Clinician insights"),
};

/** 0.125 -> "12.5%", null -> "—". */
export function pct(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return "—";
  return `${Math.round(rate * 1000) / 10}%`;
}

/** A surface is worth an operator's look when more than 20% of its answers fell back to defaults. */
export const FALLBACK_WARN_RATE = 0.2;

export function surfaceRows(overview: Pick<AiQualityOverview, "decisions">) {
  return (Object.keys(SURFACE_LABEL) as LuminaSurface[]).map((surface) => {
    const s = overview.decisions.surfaces[surface];
    return {
      surface,
      label: SURFACE_LABEL[surface],
      total: s?.total ?? 0,
      fallbackRate: s?.fallbackRate ?? null,
      safetyYieldRate: s?.safetyYieldRate ?? null,
      warn: (s?.fallbackRate ?? 0) > FALLBACK_WARN_RATE,
    };
  });
}

/** Safety rules are never switchable, whatever the API says. */
export function canToggle(rule: Pick<LuminaRuleRow, "locked" | "id">): boolean {
  return !rule.locked && !rule.id.startsWith("safety.");
}
