import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/layout/admin-shell";
import { ParentSpaceProvider } from "@/components/admin/layout/parent-space-context";
import { isParentSpaceEnabled } from "@/lib/parent-space";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · SynQ Admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ParentSpaceProvider enabled={isParentSpaceEnabled()}>
      <AdminShell>{children}</AdminShell>
    </ParentSpaceProvider>
  );
}
