import { api } from "./client";
import type { AiQualityOverview, DecisionRow, LuminaRuleRow, LuminaSurface } from "@/lib/ai-quality";

/** AI Quality Center (backend api/v1/admin/ai-quality). The service answers `{ data }`, unwrapped here. */
export const aiQualityApi = {
  overview: (days: number) => api.get<{ data: AiQualityOverview }>("/ai-quality/overview", { days }).then((r) => r.data),
  rules: () => api.get<{ data: LuminaRuleRow[] }>("/ai-quality/rules").then((r) => r.data),
  setRule: (ruleId: string, enabled: boolean, reason?: string) =>
    api.patch<{ data: { ruleId: string; enabled: boolean } }>(`/ai-quality/rules/${encodeURIComponent(ruleId)}`, { enabled, ...(reason ? { reason } : {}) }),
  decisions: (page: number, surface?: LuminaSurface) =>
    api.get<{ data: DecisionRow[]; meta: { total: number; page: number; pageSize: number } }>("/ai-quality/decisions", { page, pageSize: 25, ...(surface ? { surface } : {}) }),
};
