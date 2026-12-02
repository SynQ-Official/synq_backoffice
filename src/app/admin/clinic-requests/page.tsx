"use client";

import { ClinicRequestsView } from "@/components/admin/clinic-requests/clinic-requests-view";
import { RequirePermission } from "@/components/admin/shared/permission";

export default function ClinicRequestsPage() {
  return (
    <RequirePermission permission="clinic-requests.view">
      <ClinicRequestsView />
    </RequirePermission>
  );
}
