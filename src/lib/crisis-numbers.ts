import type { EmergencyNumberCountry } from "@/types/admin/emergency";

/** Countries with no emergency number, the ones with most patients first. */
export function countriesWithoutNumber(rows: readonly EmergencyNumberCountry[]): EmergencyNumberCountry[] {
  return rows
    .filter((row) => !row.configured)
    .sort((a, b) => b.patients - a.patients || a.country.localeCompare(b.country));
}
