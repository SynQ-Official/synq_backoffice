/**
 * Whether the "Cover now" column names the coverers of a row. A clinic on-call covers available colleagues too: their cover is not
 * shown; only an unavailable clinician's cover, or a planned absence cover in effect, is. No path aliases: tested with node --test.
 */
export function showCoverNow(row: { unavailableReason: string | null; absences: ReadonlyArray<{ active: boolean }> }): boolean {
  return row.unavailableReason !== null || row.absences.some((a) => a.active);
}
