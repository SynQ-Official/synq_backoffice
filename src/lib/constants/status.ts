import { msg } from "../../i18n/translate.ts";
import type { BadgeTone } from "@/components/ui/badge";
import type {
  AlertResolution,
  AlertStatus,
  AlertType,
  AssignmentStage,
  AssignmentStatus,
  ClinicianRole,
  CrisisStatus,
  DiagnosticStatus,
  LicenseAuthority,
  LicenseStatus,
  NotificationPriority,
  PsychologistStatus,
  RiskLevel,
  TriggerType,
  UserStatus,
} from "@/types/admin";

/**
 * Single source of truth for how each enum value is labelled and toned.
 * Tone semantics: success = healthy/done, warning = needs attention,
 * serious/danger = high risk / crisis, info = in progress, neutral = informational.
 */
export interface StatusMeta {
  label: string;
  tone: BadgeTone;
}

export const RISK_META: Record<RiskLevel, StatusMeta & { chart: string; rank: number }> = {
  LOW: { label: msg("Low"), tone: "success", chart: "var(--status-good)", rank: 1 },
  MODERATE: { label: msg("Moderate"), tone: "warning", chart: "var(--status-warning)", rank: 2 },
  HIGH: { label: msg("High"), tone: "serious", chart: "var(--status-serious)", rank: 3 },
  CRITICAL: { label: msg("Critical"), tone: "danger", chart: "var(--status-critical)", rank: 4 },
};

export const USER_STATUS_META: Record<UserStatus, StatusMeta> = {
  ACTIVE: { label: msg("Active"), tone: "success" },
  INACTIVE: { label: msg("Inactive"), tone: "neutral" },
  SUSPENDED: { label: msg("Suspended"), tone: "warning" },
  BLOCKED: { label: msg("Blocked"), tone: "danger" },
};

export const CRISIS_STATUS_META: Record<CrisisStatus, StatusMeta> = {
  PENDING: { label: msg("Pending"), tone: "warning" },
  IN_PROGRESS: { label: msg("In progress"), tone: "info" },
  ESCALATED: { label: msg("Escalated"), tone: "serious" },
  RESOLVED: { label: msg("Resolved"), tone: "success" },
  FALSE_ALERT: { label: msg("False alert"), tone: "neutral" },
};

export const ALERT_STATUS_META: Record<AlertStatus, StatusMeta> = {
  OPEN: { label: msg("Open"), tone: "warning" },
  ACKNOWLEDGED: { label: msg("Acknowledged"), tone: "info" },
  ESCALATED: { label: msg("Escalated"), tone: "serious" },
  RESOLVED: { label: msg("Resolved"), tone: "success" },
  DISMISSED: { label: msg("Dismissed"), tone: "neutral" },
};

export const DIAGNOSTIC_STATUS_META: Record<DiagnosticStatus, StatusMeta> = {
  ACTIVE: { label: msg("In progress"), tone: "info" },
  COMPLETED: { label: msg("Completed"), tone: "success" },
  ABANDONED: { label: msg("Abandoned"), tone: "warning" },
  EXPIRED: { label: msg("Expired"), tone: "neutral" },
  BLOCKED: { label: msg("Blocked"), tone: "danger" },
};

export const PSYCHOLOGIST_STATUS_META: Record<PsychologistStatus, StatusMeta> = {
  PENDING: { label: msg("Pending verification"), tone: "warning" },
  ACTIVE: { label: msg("Active"), tone: "success" },
  SUSPENDED: { label: msg("Suspended"), tone: "danger" },
  DEACTIVATED: { label: msg("Deactivated"), tone: "neutral" },
};

export const NOTIFICATION_PRIORITY_META: Record<NotificationPriority, StatusMeta> = {
  NORMAL: { label: msg("Normal"), tone: "neutral" },
  HIGH: { label: msg("High"), tone: "warning" },
  URGENT: { label: msg("Urgent"), tone: "danger" },
};

export const TRIGGER_META: Record<TriggerType, StatusMeta> = {
  NLP: { label: msg("NLP"), tone: "info" },
  JOURNAL: { label: msg("Journal"), tone: "info" },
  SPARK: { label: msg("Spark"), tone: "info" },
  DIAGNOSTIC: { label: msg("Diagnostic"), tone: "info" },
  BIOMETRICS: { label: msg("Biometrics"), tone: "info" },
  MANUAL: { label: msg("Manual"), tone: "neutral" },
};

export const ALERT_TYPE_META: Record<AlertType, StatusMeta> = {
  HIGH_RISK_JOURNAL: { label: msg("High-risk journal"), tone: "danger" },
  DRIFT_THRESHOLD: { label: msg("Drift threshold"), tone: "serious" },
  RELAPSE_SIGNATURE: { label: msg("Relapse signature"), tone: "serious" },
  MISSED_MEDICATION: { label: msg("Missed medication"), tone: "warning" },
  CHECKIN_GAP: { label: msg("Check-in gap"), tone: "warning" },
  CRISIS: { label: msg("Crisis"), tone: "danger" },
  MANUAL: { label: msg("Manual"), tone: "neutral" },
  SAFETY_REVIEW: { label: msg("Text to review"), tone: "danger" },
};

export const ALERT_RESOLUTION_META: Record<AlertResolution, StatusMeta> = {
  GROUNDING_COMPLETED: { label: msg("Grounding completed"), tone: "success" },
  CONTACT_MADE: { label: msg("Contact made"), tone: "success" },
  UNRESOLVED: { label: msg("Unresolved"), tone: "warning" },
  FALSE_ALERT: { label: msg("False alert"), tone: "neutral" },
};

export const CLINICIAN_ROLE_LABELS: Record<ClinicianRole, string> = {
  PSYCHIATRIST: msg("Psychiatrist"),
  PSYCHOLOGIST: msg("Psychologist"),
  THERAPIST: msg("Therapist"),
  NURSE: msg("Nurse"),
  CARE_COORDINATOR: msg("Care coordinator"),
};

export const LICENSE_AUTHORITY_LABELS: Record<LicenseAuthority, string> = {
  DOH_ABU_DHABI: msg("DOH Abu Dhabi"),
  DHA: msg("DHA"),
  MOHAP: msg("MOHAP"),
  OTHER: msg("Other authority"),
};

export const LICENSE_STATUS_META: Record<LicenseStatus, StatusMeta> = {
  PENDING: { label: msg("Pending verification"), tone: "warning" },
  VERIFIED: { label: msg("Verified"), tone: "success" },
  REJECTED: { label: msg("Rejected"), tone: "danger" },
  EXPIRED: { label: msg("Expired"), tone: "neutral" },
};

export const LANGUAGE_LABELS: Record<string, string> = { FR: msg("French"), EN: msg("English"), AR: msg("Arabic") };

export const DISEASE_LABELS: Record<string, string> = {
  ADHD: msg("ADHD"),
  BIPOLAR: msg("Bipolar"),
  SCHIZOPHRENIA: msg("Schizophrenia"),
  NONE: msg("Not determined"),
};

export const ASSIGNMENT_STAGE_META: Record<AssignmentStage, StatusMeta> = {
  AWAITING_CLINICIAN: { label: msg("Awaiting clinician"), tone: "warning" },
  AWAITING_PATIENT: { label: msg("Awaiting patient"), tone: "info" },
  ACTIVE: { label: msg("Active"), tone: "success" },
  DECLINED: { label: msg("Declined by clinician"), tone: "danger" },
  ENDED: { label: msg("Ended"), tone: "neutral" },
};

export const ASSIGNMENT_STATUS_META: Record<AssignmentStatus, StatusMeta> = {
  PENDING: { label: msg("Awaiting consent"), tone: "warning" },
  ACTIVE: { label: msg("Active"), tone: "success" },
  ENDED: { label: msg("Ended"), tone: "neutral" },
};
