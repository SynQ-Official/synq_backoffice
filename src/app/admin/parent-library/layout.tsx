import { notFound } from "next/navigation";
import { isParentSpaceEnabled } from "@/lib/parent-space";

// Paused parent space: the page does not exist for the administrator (no API call is made).
export default function ParentLibraryLayout({ children }: { children: React.ReactNode }) {
  if (!isParentSpaceEnabled()) notFound();
  return children;
}
