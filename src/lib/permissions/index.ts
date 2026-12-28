import { msg } from "../../i18n/translate.ts";
import type { AdminRole } from "@/types/admin";

/**
 * Frontend mirror of the backend RBAC (ADMIN_API.md → Roles). SUPER_ADMIN passes
 * everything; a permission listed with no roles is SUPER_ADMIN-only.
 *
 * This is UX protection only (hiding navigation/actions the role cannot use).
 * The backend RolesGuard remains the authority and answers 403 otherwise.
 */
const PERMISSIONS = {
  // Dashboard
  "dashboard.overview": ["ADMIN"],

  // Users
  "users.list": ["ADMIN", "SUPPORT"],
  "users.view": ["ADMIN", "SUPPORT"],
  "users.update": ["ADMIN"],
  "users.delete": ["ADMIN"],
  "users.status": ["ADMIN", "SUPPORT"],
  "users.riskHistory": ["ADMIN"],

  // Clinical operations & telemetry
  "assignments.view": ["ADMIN"],
  "assignments.manage": ["ADMIN"],
  "psychologists.view": ["ADMIN"],
  "psychologists.manage": ["ADMIN"],
  "coverage.view": ["ADMIN"],
  "coverage.manage": ["ADMIN"],
  "family.view": ["ADMIN"],
  "family.manage": ["ADMIN"],
  "system.view": ["ADMIN"],
  "system.manage": ["ADMIN"],
  "crisis.view": ["ADMIN"],
  "crisis.manage": ["ADMIN"],
  "alerts.view": ["ADMIN"],
  "alerts.reroute": ["ADMIN"],
  "alerts.dismiss": ["ADMIN"],
  // Emergency takeover: operational supervision only (the API refuses SUPPORT and FINANCE on every route).
  "emergency.view": ["ADMIN"],
  "emergency.manage": ["ADMIN"],
  "diagnostics.view": ["ADMIN"],
  "realtime.view": ["ADMIN"],
  "analytics.view": ["ADMIN"],


  // Operations
  "notifications.view": ["ADMIN"],
  "notifications.manage": ["ADMIN"],
  "clinics.view": ["ADMIN"],
  "clinics.manage": ["ADMIN"],
  "clinic-requests.view": ["ADMIN"],
  "parent-library.view": ["ADMIN"],
  "parent-library.manage": ["ADMIN"],
  "licenses.manage": ["ADMIN"],

  // Data exports
  "exports.users": ["ADMIN"],
  "exports.risks": [],
} as const satisfies Record<string, readonly AdminRole[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: AdminRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  if (role === "SUPER_ADMIN") return true;
  return (PERMISSIONS[permission] as readonly AdminRole[]).includes(role);
}

export function canAny(role: AdminRole | null | undefined, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => can(role, p));
}

export const ROLE_LABELS: Record<AdminRole, string> = {
  SUPER_ADMIN: msg("Super admin"),
  ADMIN: msg("Admin"),
  FINANCE: msg("Finance"),
  SUPPORT: msg("Support"),
};

/** First screen after sign-in for each role. */
export function homePathFor(role: AdminRole): string {
  if (role === "FINANCE") return "/admin/dashboard";
  if (role === "SUPPORT") return "/admin/users";
  return "/admin/dashboard";
}
