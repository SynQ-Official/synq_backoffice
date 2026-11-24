"use client";

import { EmergencyView } from "@/components/admin/emergency/emergency-view";
import { RequirePermission } from "@/components/admin/shared/permission";

export default function EmergencyPage() {
  return (
    <RequirePermission permission="emergency.view">
      <EmergencyView />
    </RequirePermission>
  );
}
