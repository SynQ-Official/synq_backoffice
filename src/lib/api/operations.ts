import { api, apiDownload } from "./client";
import type {
  AdminNotification,
  Clinic,
  ClinicAccessRequest,
  ClinicInput,
  LicenseVerification,
  LicenseVerifyInput,
  LicenseVerifyResult,
  BroadcastInput,
  NotificationAudience,
  NotificationSummary,
  NotificationType,
  PageQuery,
  Paginated,
  ParentLibraryFilters,
  ParentLibraryInput,
  ParentLibraryItem,
  ParentLibraryList,
  ParentLibraryStatus,
  UserStatus,
} from "@/types/admin";

export interface NotificationFilters extends PageQuery {
  type?: NotificationType;
  read?: boolean;
  from?: string;
  audience?: NotificationAudience;
  mine?: boolean;
}

export const notificationsApi = {
  list: (filters: NotificationFilters) => api.get<Paginated<AdminNotification>>("/notifications", { ...filters }),
  summary: () => api.get<NotificationSummary>("/notifications/summary"),
  markAllMineRead: () => api.patch<{ updated: number }>("/notifications/read-all"),
  broadcast: (input: BroadcastInput) => api.post<{ audience: string; sent: number }>("/notifications/broadcast", input),
  markRead: (id: string) => api.patch<AdminNotification>(`/notifications/${id}/read`),
  remove: (id: string) => api.delete<{ id: string; deleted: boolean }>(`/notifications/${id}`),
};

export const clinicRequestsApi = {
  list: (query: PageQuery) => api.get<Paginated<ClinicAccessRequest>>("/clinic-access-requests", { ...query }),
};

export const clinicsApi = {
  list: () => api.get<Clinic[]>("/clinics"),
  get: (id: string) => api.get<Clinic>(`/clinics/${id}`),
  /** The creation answer has no member list yet (a new clinic has none); the detail call returns it. */
  create: (input: ClinicInput) => api.post<Omit<Clinic, "members">>("/clinics", input),
  update: (id: string, input: Partial<ClinicInput>) => api.patch<Clinic>(`/clinics/${id}`, input),
  /** Suspends (false) or reopens (true) a clinic. The reason is kept in the audit log. */
  setStatus: (id: string, isActive: boolean, reason: string) => api.patch<Clinic>(`/clinics/${id}/status`, { isActive, reason }),
  remove: (id: string) => api.delete<{ message: string }>(`/clinics/${id}`),
};

/** Item endpoints answer `{ data: item }` (no success envelope), so the client does not unwrap them. */
type ParentLibraryItemEnvelope = { data: ParentLibraryItem };

export const parentLibraryApi = {
  list: (filters: ParentLibraryFilters) => api.get<ParentLibraryList>("/parent-library", { ...filters }),
  get: (id: string) => api.get<ParentLibraryItemEnvelope>(`/parent-library/${id}`),
  create: (input: ParentLibraryInput) => api.post<ParentLibraryItemEnvelope>("/parent-library", input),
  update: (id: string, input: Partial<ParentLibraryInput>) => api.patch<ParentLibraryItemEnvelope>(`/parent-library/${id}`, input),
  /** expectedUpdatedAt is the item's updatedAt as received; a changed item answers 409. */
  setStatus: (id: string, status: ParentLibraryStatus, expectedUpdatedAt: string) =>
    api.patch<ParentLibraryItemEnvelope>(`/parent-library/${id}/status`, { status, expectedUpdatedAt }),
};

export const licensesApi = {
  verify: (psychologistId: string, input: LicenseVerifyInput) =>
    api.post<LicenseVerifyResult>(`/psychologists/${psychologistId}/license/verify`, input),
  reject: (psychologistId: string, rejectionReason: string) =>
    api.post<LicenseVerification>(`/psychologists/${psychologistId}/license/reject`, { rejectionReason }),
};

export interface ExportQuery {
  reason: string;
  from?: string;
  to?: string;
}

export const exportsApi = {
  users: (query: ExportQuery & { status?: UserStatus }) => apiDownload("/export/users", { ...query }),
  risks: (query: ExportQuery) => apiDownload("/export/risks", { ...query }),
};
