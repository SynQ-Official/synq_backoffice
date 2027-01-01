import type { ClinicianRole, PsychologistStatus } from "./enums";

export type EmergencyCaseStatus = "OPEN" | "RESOLVED";

/** One administrative emergency takeover (`/admin/emergency/cases`): metadata only, never clinical content. */
export interface EmergencyCase {
  id: string;
  userId: string;
  status: EmergencyCaseStatus;
  reason: string;
  openedById: string | null;
  fromPsychologistId: string | null;
  toPsychologistId: string | null;
  toAssignmentId: string | null;
  transferReason: string | null;
  transferredAt: string | null;
  crisisEventId: string | null;
  resolvedById: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  createdAt: string;
  user: { patientNumber: number; nickname: string };
}

/** An absence (leave, travel, unavailable) of a clinician that is active at the time of the request. */
export interface ClinicianAbsence {
  id?: string;
  kind: string;
  startsAt: string;
  endsAt: string;
}

/** `GET /admin/emergency/psychologists/:id/availability`. */
export interface ClinicianAvailability {
  data: {
    current: { available: boolean; absence: ClinicianAbsence | null };
  };
}

/** `GET /admin/emergency/patients/:id/context`: what an emergency decision needs. Viewing it is audited. */
export interface EmergencyContext {
  data: {
    patient: { id: string; patientNumber: number; nickname: string; status: string };
    careTeam: Array<{
      id: string;
      status: string;
      isPrimary: boolean;
      consentedAt: string | null;
      psychologist: { id: string; firstName: string; lastName: string; clinicalRole: ClinicianRole; status: PsychologistStatus };
      currentAbsence: ClinicianAbsence | null;
    }>;
    openCrises: number;
    openCase: { id: string; createdAt: string } | null;
  };
}

/** One country of the emergency-number table. `patients`: patients whose clinic is in that country. */
export interface EmergencyNumberCountry {
  country: string;
  configured: boolean;
  patients: number;
}

/** `GET /admin/crisis/emergency-numbers`: `meta.missing` lists the countries with no number. */
export interface EmergencyNumbersResult {
  data: EmergencyNumberCountry[];
  meta: { missing: string[] };
}
