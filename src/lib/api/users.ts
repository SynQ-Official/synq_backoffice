import { api } from "./client";
import type { OpenCases } from "../open-cases";
import type {
  AdminUser,
  AdminUserDetail,
  ClosedContact,
  DiseaseType,
  Language,
  PageQuery,
  Paginated,
  RiskHistoryPoint,
  RiskLevel,
  SortOrder,
  UserStatus,
} from "@/types/admin";

export interface UserFilters extends PageQuery {
  status?: UserStatus;
  lang?: Language;
  risk_level?: RiskLevel;
  detected_disease?: DiseaseType;
  from?: string;
  to?: string;
  last_active_days?: number;
  min_crises?: number;
  search?: string;
  sort_by?: "created_at" | "last_active_at" | "nickname" | "email";
  order?: SortOrder;
}

export interface UserUpdateInput {
  nickname?: string;
  email?: string;
  language?: Language;
  status?: UserStatus;
}

export const usersApi = {
  list: (filters: UserFilters) => api.get<Paginated<AdminUser>>("/users", { ...filters }),
  get: (id: string) => api.get<AdminUserDetail>(`/users/${id}`),
  /** Contact of a closed account whose open alert has no clinician. The reason is recorded. */
  closedContact: (id: string, reason: string) => api.post<ClosedContact>(`/users/${id}/closed-contact`, { reason }),
  update: (id: string, input: UserUpdateInput) => api.patch<AdminUser>(`/users/${id}`, input),
  /** Never cached: the administrator reviews the open cases as they stand when the deletion window opens. */
  openCases: (id: string) => api.get<OpenCases>(`/users/${id}/open-cases`),
  remove: (id: string, input: { reason: string; confirmedCaseIds: string[] }) =>
    api.delete<{ id: string; deletedAt: string; closedCrises: number; closedAlerts: number; closedEmergencies: number }>(`/users/${id}`, input),
  updateStatus: (id: string, input: { status: UserStatus; reason: string }) =>
    api.patch<{ id: string; status: UserStatus }>(`/users/${id}/status`, input),
  riskHistory: (id: string) => api.get<RiskHistoryPoint[]>(`/users/${id}/risk-history`),
};
