import { api } from "./client";

/** Mirrors `synq_backend/src/modules/family/admin-family.*`. No clinical content (observations, notes) is exposed. */
export type FamilyStatus = "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "ACTIVE" | "REJECTED" | "SUSPENDED" | "REVOKED" | "AUTONOMOUS";

export interface FamilyLinkRow {
  id: string;
  status: FamilyStatus;
  version: number;
  relationship: "MOTHER" | "FATHER" | "LEGAL_GUARDIAN" | "OTHER_CAREGIVER";
  updatedAt: string;
  submittedAt: string | null;
  parent: { id: string; name: string; email: string; status: string };
  child: { id: string; firstName: string | null; age: number | null; patientCode: string };
  clinician: { id: string; name: string; email: string } | null;
  permissions: Record<string, boolean>;
}

export interface FamilyAuditRow {
  id: string;
  event: string;
  actorType: string;
  actorId: string | null;
  actorRole: string | null;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  reason: string | null;
  createdAt: string;
}

export interface FamilyFilters {
  status?: FamilyStatus;
  page?: number;
  limit?: number;
}

export const familyApi = {
  list: (filters: FamilyFilters) =>
    api.get<{ data: FamilyLinkRow[]; meta: { page: number; limit: number; total: number; byStatus: Partial<Record<FamilyStatus, number>> } }>("/family-links", { ...filters }),
  audit: (id: string) => api.get<{ data: FamilyAuditRow[] } | FamilyAuditRow[]>(`/family-links/${id}/audit`),
  suspend: (id: string, version: number, reason: string) => api.post(`/family-links/${id}/suspend`, { version, reason }),
  revoke: (id: string, version: number, reason: string) => api.post(`/family-links/${id}/revoke`, { version, reason }),
  reassign: (id: string, version: number, clinicianEmail: string, reason: string) => api.post(`/family-links/${id}/reassign`, { version, clinicianEmail, reason }),
};
