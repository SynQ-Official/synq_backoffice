import { api } from "./client";
import type {
  ClinicianAvailability,
  EmergencyCase,
  EmergencyCaseStatus,
  EmergencyContext,
  PageQuery,
  Paginated,
} from "@/types/admin";

export interface EmergencyFilters extends PageQuery {
  status?: EmergencyCaseStatus;
}

/**
 * Emergency takeover (`/admin/emergency/*`, ADMIN and SUPER_ADMIN only). Every call that changes something needs a reason
 * of at least 10 characters. An administrator supervises (transfer, SOS to the care team, administrative close): they never
 * act as a clinician and these routes cannot grant a family access.
 */
export const emergencyApi = {
  context: (patientId: string) => api.get<EmergencyContext>(`/emergency/patients/${patientId}/context`),
  availability: (psychologistId: string) => api.get<ClinicianAvailability>(`/emergency/psychologists/${psychologistId}/availability`),
  list: (filters: EmergencyFilters) => api.get<Paginated<EmergencyCase>>("/emergency/cases", { ...filters }),
  open: (patientId: string, reason: string) => api.post<EmergencyCase>("/emergency/cases", { patientId, reason }),
  transfer: (caseId: string, toPsychologistId: string, reason: string) =>
    api.post<EmergencyCase>(`/emergency/cases/${caseId}/transfer`, { toPsychologistId, reason }),
  sos: (caseId: string, reason: string) => api.post<EmergencyCase>(`/emergency/cases/${caseId}/sos`, { reason }),
  resolve: (caseId: string, reason: string) => api.post<EmergencyCase>(`/emergency/cases/${caseId}/resolve`, { reason }),
};
