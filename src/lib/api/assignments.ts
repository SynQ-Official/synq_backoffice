import { api } from "./client";
import type { ClinicianCreateInput } from "@/lib/clinician-form";
import type {
  AssignmentInput,
  AssignmentStage,
  AssignmentStatus,
  PsychologistDetail,
  PsychologistStatusResult,
  PsychologistUpdateInput,
  PsychologistUpdateResult,
  PageQuery,
  Paginated,
  PatientAssignment,
  PsychologistDirectoryEntry,
  PsychologistStatus,
} from "@/types/admin";

export interface AssignmentFilters extends PageQuery {
  id?: string;
  userId?: string;
  psychologistId?: string;
  status?: AssignmentStatus;
  stage?: AssignmentStage;
  /** true: the ACTIVE follow-ups of deactivated clinicians. */
  toReassign?: boolean;
}

export interface DirectoryFilters extends PageQuery {
  status?: PsychologistStatus;
  search?: string;
  /** true: only clinicians who can take a patient (no care coordinator). */
  clinical?: boolean;
}

export const assignmentsApi = {
  directory: (filters: DirectoryFilters) => api.get<Paginated<PsychologistDirectoryEntry>>("/psychologists", { ...filters }),
  list: (filters: AssignmentFilters) => api.get<Paginated<PatientAssignment>>("/assignments", { ...filters }),
  create: (input: AssignmentInput) => api.post<PatientAssignment>("/assignments", input),
  end: (id: string, reason: string) => api.patch<PatientAssignment>(`/assignments/${id}/end`, { reason }),
  makePrimary: (id: string) => api.patch<PatientAssignment>(`/assignments/${id}/primary`),
};

/** Whether the e-mail with the activation link left. */
export type LinkResult = "SENT" | "FAILED";

export const psychologistsApi = {
  directory: assignmentsApi.directory,
  get: (id: string) => api.get<PsychologistDetail>(`/psychologists/${id}`),
  setStatus: (id: string, status: PsychologistStatus, reason: string) =>
    api.patch<PsychologistStatusResult>(`/psychologists/${id}/status`, { status, reason }),
  update: (id: string, input: PsychologistUpdateInput) => api.patch<PsychologistUpdateResult>(`/psychologists/${id}`, input),
  /** Creates the clinician; the API e-mails a link to choose a password. Never retried: a repeat would refuse or re-send. */
  create: (input: ClinicianCreateInput) => api.post<{ id: string; invite: LinkResult }>("/psychologists", input),
  /** Sends the set-password link again. */
  invite: (id: string) => api.post<{ id: string; invite: LinkResult }>(`/psychologists/${id}/invite`),
};
