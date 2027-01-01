import { msg } from "../../i18n/translate.ts";
import {
  Bell,
  BellRing,
  BookOpen,
  Building2,
  Download,
  FileBadge,
  Gauge,
  HeartHandshake,
  HeartPulse,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  CalendarClock,
  UserCog,
  ShieldAlert,
  Siren,
  Sparkles,
  Stethoscope,
  Radio,
  Users,
  UserRoundCheck,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/lib/permissions";
import type { NotificationReference, NotificationReferenceKind } from "@/types/admin";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Visible when the role has ANY of these permissions. */
  permissions: Permission[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAVIGATION: NavGroup[] = [
  {
    label: msg("Overview"),
    items: [
      { label: msg("Dashboard"), href: "/admin/dashboard", icon: LayoutDashboard, permissions: ["dashboard.overview"] },
      { label: msg("System health"), href: "/admin/system", icon: HeartPulse, permissions: ["system.view"] },
      { label: msg("Live users"), href: "/admin/realtime", icon: Radio, permissions: ["realtime.view"] },
    ],
  },
  {
    label: msg("Patients"),
    items: [
      { label: msg("Users"), href: "/admin/users", icon: Users, permissions: ["users.list"] },
      { label: msg("Diagnostics"), href: "/admin/diagnostics", icon: Stethoscope, permissions: ["diagnostics.view"] },
    ],
  },
  {
    label: msg("Clinical Operations"),
    items: [
      { label: msg("Crisis Events"), href: "/admin/crisis-events", icon: Siren, permissions: ["crisis.view"] },
      { label: msg("Clinical Alerts"), href: "/admin/clinical-alerts", icon: ShieldAlert, permissions: ["alerts.view"] },
      { label: msg("Emergency cases"), href: "/admin/emergency", icon: LifeBuoy, permissions: ["emergency.view"] },
    ],
  },
  {
    label: msg("Analytics"),
    items: [
      { label: msg("Detection Quality"), href: "/admin/model-drift", icon: Gauge, permissions: ["analytics.view"] },
      { label: msg("AI Quality Center"), href: "/admin/ai-quality", icon: Sparkles, permissions: ["analytics.view"] },
    ],
  },
  {
    label: msg("Operations"),
    items: [
      { label: msg("Notifications"), href: "/admin/notifications", icon: BellRing, permissions: ["notifications.view"] },
      { label: msg("Clinics"), href: "/admin/clinics", icon: Building2, permissions: ["clinics.view"] },
      { label: msg("Clinic requests"), href: "/admin/clinic-requests", icon: Inbox, permissions: ["clinic-requests.view"] },
      { label: msg("Psychologists"), href: "/admin/psychologists", icon: UserCog, permissions: ["psychologists.view"] },
      { label: msg("Assignments"), href: "/admin/assignments", icon: UserRoundCheck, permissions: ["assignments.view"] },
      { label: msg("Family access"), href: "/admin/family", icon: HeartHandshake, permissions: ["family.view"] },
      { label: msg("Parent library"), href: "/admin/parent-library", icon: BookOpen, permissions: ["parent-library.view"] },
      { label: msg("Coverage"), href: "/admin/coverage", icon: CalendarClock, permissions: ["coverage.view"] },
      { label: msg("Licenses"), href: "/admin/licenses", icon: FileBadge, permissions: ["licenses.manage"] },
    ],
  },
  {
    label: msg("Data"),
    items: [
      { label: msg("Exports"), href: "/admin/exports", icon: Download, permissions: ["exports.users", "exports.risks"] },
    ],
  },
];

export const NOTIFICATIONS_ICON = Bell;

export interface NotificationTarget {
  href: string;
  /** Name of the page the link opens, e.g. "Crisis Events". */
  label: string;
  permission: Permission;
}

/**
 * The single place that decides which page owns a record a notification points to. Each record kind opens exactly
 * one page. Pages that hold records individually read `?focus=<id>` to land on the record; coverage is a whole-team
 * screen, so it opens unfocused.
 */
const TARGETS: Record<NotificationReferenceKind, (id: string) => NotificationTarget> = {
  CRISIS_EVENT: (id) => ({ href: `/admin/crisis-events?focus=${id}`, label: msg("Crisis Events"), permission: "crisis.view" }),
  CLINICAL_ALERT: (id) => ({ href: `/admin/clinical-alerts?focus=${id}`, label: msg("Clinical Alerts"), permission: "alerts.view" }),
  ASSIGNMENT: (id) => ({ href: `/admin/assignments?focus=${id}`, label: msg("Assignments"), permission: "assignments.view" }),
  PSYCHOLOGIST: (id) => ({ href: `/admin/psychologists?focus=${id}`, label: msg("Psychologists"), permission: "psychologists.view" }),
  COVERAGE: () => ({ href: "/admin/coverage", label: msg("Coverage"), permission: "coverage.view" }),
  LICENSE: (id) => ({ href: `/admin/licenses?focus=${id}`, label: msg("Licenses"), permission: "licenses.manage" }),
  PATIENT: (id) => ({ href: `/admin/users/${id}`, label: msg("Users"), permission: "users.view" }),
  CLINIC_REQUEST: () => ({ href: "/admin/clinic-requests", label: msg("Clinic requests"), permission: "clinic-requests.view" }),
};

export function notificationTarget(reference: NotificationReference | null | undefined): NotificationTarget | null {
  return reference ? TARGETS[reference.kind](reference.id) : null;
}

export function findNavItem(pathname: string): { group: NavGroup; item: NavItem } | null {
  for (const group of NAVIGATION) {
    for (const item of group.items) {
      if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return { group, item };
    }
  }
  return null;
}
