import { api } from "./client";
import type { ClinicalRule, FalsePositives, ModelDrift } from "@/types/admin";

export const analyticsApi = {
  clinicalRules: () => api.get<{ data: ClinicalRule[] }>("/clinical-rules"),
  modelDrift: () => api.get<ModelDrift>("/model-drift"),
  falsePositives: () => api.get<FalsePositives>("/false-positives"),
};
