/**
 * The roles that take a patient, read the clinical record and receive clinical alerts. The care coordinator is the one
 * role left out. Mirrors CLINICAL_WRITE_ROLES in synq_backend (src/common/utils/clinical.constants.ts).
 * No path aliases and no browser globals: tested with `node --test` (src/lib/clinical-roles.test.mjs).
 */
const CLINICAL_ROLES: readonly string[] = ["PSYCHIATRIST", "PSYCHOLOGIST", "THERAPIST", "NURSE"];

export const isClinicalRole = (role: string | null | undefined): boolean => !!role && CLINICAL_ROLES.includes(role);
