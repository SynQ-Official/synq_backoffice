"use client";

import { ParentLibraryView } from "@/components/admin/parent-library/parent-library-view";
import { RequirePermission } from "@/components/admin/shared/permission";

export default function ParentLibraryPage() {
  return (
    <RequirePermission permission="parent-library.view">
      <ParentLibraryView />
    </RequirePermission>
  );
}
