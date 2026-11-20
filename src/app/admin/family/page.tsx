"use client";

import { FamilyView } from "@/components/admin/family/family-view";
import { RequirePermission } from "@/components/admin/shared/permission";

export default function FamilyAccessPage() {
  return (
    <RequirePermission permission="family.view">
      <FamilyView />
    </RequirePermission>
  );
}
