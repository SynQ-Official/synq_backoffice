import type { PsychologistDirectoryEntry } from "@/types/admin";

/** Resubmission: rejected earlier, account back to PENDING, latest licence verification still REJECTED. */
export function isResubmission(entry: Pick<PsychologistDirectoryEntry, "status" | "latestLicenseVerification">): boolean {
  return entry.status === "PENDING" && entry.latestLicenseVerification?.status === "REJECTED";
}
