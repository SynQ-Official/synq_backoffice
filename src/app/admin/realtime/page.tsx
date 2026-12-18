"use client";

import { RequirePermission } from "@/components/admin/shared/permission";
import { RealtimeView } from "@/components/admin/realtime/realtime-view";

export default function RealtimePage() {
  return (
    <RequirePermission permission="realtime.view">
      <RealtimeView />
    </RequirePermission>
  );
}
