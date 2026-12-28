/**
 * Admin API response models. Field lists mirror what the backend selects for
 * admin endpoints; clinical content (crisis message, flagged words, trigger
 * details, resolution notes, alert description/context, Mira messages/summary/
 * report) is intentionally absent and must never be rendered.
 */
import type {
  AdminRole,
  AlertResolution,
  AlertStatus,
  AlertType,
  ClinicianRole,
  CrisisStatus,
  DiagnosticStatus,
  DiseaseType,
  Language,
  LicenseAuthority,
  LicenseStatus,
  NotificationPriority,
  NotificationType,
  PsychologistStatus,
  AssignmentStatus,
  RiskLevel,
  TriggerType,
  UserStatus,
} from "./enums";

/** Prisma Decimal columns serialize as strings. */
export type DecimalValue = string | number;

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PageQuery {
  page?: number;
  limit?: number;
}

export type SortOrder = "asc" | "desc";

/* ------------------------------------------------------------------ Auth */

export interface AdminPrincipal {
  id: string;
  email: string;
  role: AdminRole;
}

export interface AdminProfile extends AdminPrincipal {
  firstName: string | null;
  lastName: string | null;
  is2FAEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface TwoFactorEnrollment {
  secret: string;
  otpauth_url: string;
  qr_code: string;
}

/* ----------------------------------------------------------------- Users */

export interface PatientRef {
  id: string;
  patientNumber: number;
  nickname?: string;
}

export interface AdminUser {
  id: string;
  patientNumber: number;
  nickname: string;
  email: string;
  language: Language;
  status: UserStatus;
  detectedDisease: DiseaseType | null;
  riskLevel: RiskLevel | null;
  crisisCount: number;
  createdAt: string;
  lastActiveAt: string | null;
}

export interface AdminUserDetail extends AdminUser {
  baselineWpm: number | null;
  baselineBackspace: number | null;
  deletedAt: string | null;
  /** Closed account with an open alert nobody holds: the contact can be read, with a reason. */
  closedContactAvailable?: boolean;
}

export interface ClosedContact { firstName: string | null; phone: string | null; email: string | null }

export interface RiskHistoryPoint {
  id: string;
  riskLevel: RiskLevel;
  orientation: DiseaseType | null;
  confidence: number | null;
  completedAt: string | null;
  createdAt: string;
}

/* -------------------------------------------------------------- Sessions */

export interface UserSession {
  id: string;
  userId: string;
  startTime: string;
  endTime: string | null;
  durationSeconds: number | null;
  wpmAvg: number | null;
  burstRatio: number | null;
  backspaceRate: number | null;
  mouseVariance: number | null;
  scrollSpeedAvg: number | null;
  keyPressCount: number | null;
  backspaceCount: number | null;
  colorThemeApplied: string | null;
  isCrisisDetected: boolean;
  crisisScore: number | null;
  deviceType: string | null;
  browser: string | null;
  createdAt: string;
  updatedAt: string;
  user?: PatientRef;
}

export interface UserSessionDetail extends UserSession {
  crisisEvents: Array<{
    id: string;
    status: CrisisStatus;
    triggerType: TriggerType;
    detectedRiskLevel: RiskLevel;
    createdAt: string;
  }>;
}

export interface SessionAnalytics {
  totalSessions: number;
  avgWpm: number | null;
  avgBurstRatio: number | null;
  avgBackspaceRate: number | null;
  avgMouseVariance: number | null;
  avgScrollSpeed: number | null;
}

/* ------------------------------------------------------------- Analytics */

export type BehavioralAnalytics = SessionAnalytics;

export interface ModelDrift {
  totalSessions7d: number;
  crisisSessions7d: number;
  /** Formatted percentage string, e.g. "3.20%". */
  crisisRate: string;
  previousPeriodCrisis: number;
  driftDetected: boolean;
  alert: string | null;
  byAgent: {
    mira: { sessions7d: number; crisis7d: number };
    journal: { analyses7d: number; flagged7d: number };
    /** Counts only: Spark keeps no per-plan record to divide by, so it stays out of the crisis rate. */
    spark?: { crisis7d: number; previousPeriodCrisis: number };
  };
}

export interface FalsePositives {
  totalCrisis: number;
  falseAlerts: number;
  /** Formatted percentage string, e.g. "12.50%". */
  falsePositiveRate: string;
  byTriggerType: Array<{ triggerType: TriggerType; _count: number }>;
}

/* ---------------------------------------------------------------- Crisis */

export interface CrisisEvent {
  id: string;
  userId: string | null;
  sessionId: string | null;
  diagnosticSessionId: string | null;
  handledById: string | null;
  handledByPsychologistId: string | null;
  triggerType: TriggerType;
  status: CrisisStatus;
  detectedDisease: DiseaseType | null;
  detectedRiskLevel: RiskLevel;
  nlpScore: number | null;
  /** Words that flagged the crisis; the API returns them for crisis events. */
  flaggedWords?: string[];
  handledAt: string | null;
  escalatedAt: string | null;
  slaBreached: boolean;
  slaDeadline: string | null;
  createdAt: string;
  updatedAt: string;
  user: PatientRef | null;
  handledBy: { id: string; email: string } | null;
  handledByPsychologist?: { id: string; firstName: string; lastName: string } | null;
  clinicalAlert: { id: string; status: AlertStatus; routedToId: string | null; slaDeadline?: string | null } | null;
}

/** Where an open crisis's alert went. `reason` is absent while a clinician holds it. */
export interface CrisisRouting {
  clinicalAlertId: string | null;
  routedToId: string | null;
  unrouted: boolean;
  reason?: "ANONYMOUS_SESSION" | "NO_CLINICIAN" | "NO_SAFETY_CONSENT" | "NOBODY_AVAILABLE" | null;
}

export interface CrisisEventDetail extends CrisisEvent {
  session: UserSession | null;
  /** Null once the crisis is closed. */
  routing: CrisisRouting | null;
}

export interface EscalationResult extends CrisisEventDetail {
  /** Null only when the crisis closed at the same instant as the escalation. */
  routing: CrisisRouting | null;
}

/* -------------------------------------------------------- Clinical alerts */

export interface ClinicalAlert {
  id: string;
  userId: string;
  patientRef: string;
  type: AlertType;
  severity: RiskLevel;
  status: AlertStatus;
  title: string;
  crisisEventId: string | null;
  routedToId: string | null;
  routedTo: { id: string; firstName: string; lastName: string; status: PsychologistStatus } | null;
  slaDeadline: string | null;
  triggeredAt: string;
  acknowledgedById: string | null;
  acknowledgedAt: string | null;
  resolution: AlertResolution | null;
  resolvedAt: string | null;
  escalationLevel: number;
  escalatedAt: string | null;
  createdAt: string;
  updatedAt: string;
  slaBreached: boolean;
  /** Set for CRISIS and HIGH_RISK_JOURNAL alerts. */
  crisisWords?: string[];
  /** True while the alert is waiting for a clinician (UNROUTED signal). */
  signal?: boolean;
}

/* ----------------------------------------------------------- Diagnostics */

export interface DiagnosticSession {
  id: string;
  status: DiagnosticStatus;
  language: Language;
  stage: string;
  orientation: DiseaseType | null;
  riskLevel: RiskLevel | null;
  confidence: number | null;
  messageCount: number;
  lastSafetyLevel: RiskLevel | null;
  miraVersion: string | null;
  attemptNumber: number;
  lastActivityAt: string;
  expiresAt: string | null;
  completedAt: string | null;
  claimedAt: string | null;
  createdAt: string;
  updatedAt: string;
  userId: string | null;
}

export interface DateRangeEcho {
  from: string | null;
  to: string | null;
}

export interface DiagnosticStats {
  range: DateRangeEcho;
  total: number;
  byStatus: Record<string, number>;
  byOrientation: Record<string, number>;
  byRiskLevel: Record<string, number>;
  byLanguage: Record<string, number>;
  /** 0..1 */
  completionRate: number;
  /** 0..1 */
  abandonmentRate: number;
  abandonmentByStage: Record<string, number>;
}

export interface DiagnosticFunnel {
  range: DateRangeEcho;
  steps: Array<{
    step: "started" | "completed" | "claimed";
    count: number;
    /** 0..1 */
    rateFromPrevious?: number;
    unit?: "users";
  }>;
}

/* ------------------------------------------------------------- Dashboard */

export interface DashboardStats {
  totalUsers: number;
  activeUsers: number;
  todaySessions: number;
  todayCrises: number;
  totalCrises: number;
  criticalCrisesPending: number;
}

export interface DashboardKpis {
  newUsers30d: number;
  totalSessions30d: number;
  /** 0..100 */
  crisisResolutionRate: number;
  avgSlaMinutes: number;
  slaTarget: number;
  slaMet: boolean;
}

export interface DashboardRiskOverview {
  byRiskLevel: Array<{ riskLevel: RiskLevel | null; _count: number }>;
  byProfile: Array<{ detectedDisease: DiseaseType | null; _count: number }>;
}

export interface DashboardUserActivity {
  sessionsPerWeek: number;
  activeUsers7d: number;
  totalUsers: number;
  /** 0..100 */
  retentionRate: number;
}

/* --------------------------------------------------------- Notifications */

export type NotificationReferenceKind =
  | "CRISIS_EVENT"
  | "CLINICAL_ALERT"
  | "ASSIGNMENT"
  | "PSYCHOLOGIST"
  | "COVERAGE"
  | "LICENSE"
  | "PATIENT"
  | "CLINIC_REQUEST";

/** The record a notification is about; `notificationTarget` maps it to the one page that owns that record. */
export interface NotificationReference {
  kind: NotificationReferenceKind;
  id: string;
}

export interface AdminNotification {
  id: string;
  reference: NotificationReference | null;
  audience: "ADMIN" | "PSYCHOLOGIST" | "PATIENT";
  /** Patient code, clinician name or admin e-mail. */
  recipient: string | null;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  message: string;
  isRead: boolean;
  readAt: string | null;
  channels: string[];
  createdAt: string;
  user: { id: string; patientNumber: number } | null;
  admin: { id: string; email: string } | null;
}

/* ------------------------------------------------------ Clinics/licenses */

export interface ClinicMember {
  id: string;
  firstName: string;
  lastName: string;
  clinicalRole: ClinicianRole;
  status: PsychologistStatus;
}

export interface Clinic {
  id: string;
  name: string;
  country: string;
  timezone: string;
  emergencyNumber: string | null;
  /** null = technical default (15 min). Not validated. */
  crisisResponseMinutes: number | null;
  /** null = technical default (72 h). Not validated. */
  alertResponseHours: number | null;
  /** Texts to review; null = technical default (24 h). Not validated. */
  reviewResponseHours: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  members: ClinicMember[];
}

export interface ClinicInput {
  name: string;
  /** Create only: a clinic never changes country. */
  country?: string;
  timezone?: string;
  /** Sent only when the clinic has no number yet: it is never changed or cleared. */
  emergencyNumber?: string;
  /** null restores the technical default (update only). */
  crisisResponseMinutes?: number | null;
  /** null restores the technical default (update only). */
  alertResponseHours?: number | null;
  /** null restores the technical default (update only). */
  reviewResponseHours?: number | null;
}

export interface LicenseVerifyInput {
  authority: LicenseAuthority;
  licenseNumber: string;
  authorityName?: string;
  expiresAt?: string;
  evidenceUrl?: string;
}

/** The verification answer: the account status the verification left (a suspended clinician stays suspended). */
export interface LicenseVerifyResult extends LicenseVerification {
  psychologistStatus: PsychologistStatus;
}

export interface LicenseVerification {
  id: string;
  psychologistId: string;
  authority: LicenseAuthority;
  licenseNumber: string;
  status: LicenseStatus;
  verifiedAt: string | null;
  expiresAt: string | null;
}

/* ------------------------------------------------------------ Assignments */

export interface PsychologistDirectoryEntry {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  clinicalRole: ClinicianRole;
  status: PsychologistStatus;
  specialties: string[];
  licenseNumber: string | null;
  verifiedAt: string | null;
  createdAt: string;
  clinic: { id: string; name: string } | null;
  activeCaseload: number;
  lastLoginAt: string | null;
  is2FAEnabled: boolean;
  /** Patient requests this clinician has not answered yet. */
  awaitingClinician: number;
  oldestRequestAt: string | null;
  /** Latest licence verification. A REJECTED one on a PENDING account marks a resubmission. */
  latestLicenseVerification: {
    status: LicenseStatus;
    rejectionReason: string | null;
    createdAt: string;
    verifiedAt: string | null;
  } | null;
}

export interface PatientAssignment {
  id: string;
  status: AssignmentStatus;
  stage: import("./ops").AssignmentStage;
  psychologistAcceptedAt: string | null;
  psychologistDeclinedAt: string | null;
  declineReason: string | null;
  isPrimary: boolean;
  /** Set when a colleague proposed this follow-up as a transfer of their own patient. */
  transferFromId?: string | null;
  /** Set by the list endpoint: whether the patient has an ACTIVE primary clinician. */
  patientHasPrimary?: boolean;
  assignedAt: string;
  consentedAt: string | null;
  endedAt: string | null;
  endReason: string | null;
  user: { id: string; patientNumber: number; nickname: string };
  psychologist: { id: string; firstName: string; lastName: string; clinicalRole: ClinicianRole; status: PsychologistStatus };
  assignedBy: { id: string; email: string } | null;
}

export interface AssignmentInput {
  userId: string;
  psychologistId: string;
  isPrimary?: boolean;
}

/* ------------------------------------------------------- Clinic requests */

/** A request sent from the public website's /clinic-access form. */
export interface ClinicAccessRequest {
  id: string;
  fullName: string;
  email: string;
  clinicName: string;
  country: "AE" | "TN";
  phone: string | null;
  message: string | null;
  language: "EN" | "AR";
  createdAt: string;
}

export interface ClinicalRule { key: string; label: string; condition: string; usedFor: string; active: boolean; validated: boolean }
