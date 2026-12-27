/** Fields of the create-clinician form. The API names the same fields in `errors[]`. */
export interface ClinicianDraft {
  email: string;
  firstName: string;
  lastName: string;
  clinicalRole: string;
  clinicId: string;
  licenseNumber: string;
  language: string;
  phone: string;
}

export type ClinicianField = "email" | "firstName" | "lastName" | "clinicalRole" | "clinicId" | "licenseNumber" | "language" | "phoneNumber";

/** What `POST /admin/psychologists` takes. Empty optional fields are left out. */
export interface ClinicianCreateInput {
  email: string;
  firstName: string;
  lastName: string;
  clinicalRole: string;
  clinicId: string;
  licenseNumber?: string;
  language?: string;
  phoneNumber?: string;
}

export const CLINICIAN_LANGUAGES = ["EN", "AR"] as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_MAX = 80;
const LICENSE_MAX = 64;

/**
 * The request for the form, or the message to show on each field that is wrong. Clinic is required: a clinician always has one.
 * `phoneOk` is the app's phone check (`checkPhone`), passed in so this file has no imports and runs under `node --test`.
 */
export function clinicianPayload(
  draft: ClinicianDraft,
  phoneOk: (raw: string) => boolean,
): { ok: true; input: ClinicianCreateInput } | { ok: false; errors: Partial<Record<ClinicianField, string>> } {
  const errors: Partial<Record<ClinicianField, string>> = {};
  const email = draft.email.trim();
  const firstName = draft.firstName.trim();
  const lastName = draft.lastName.trim();
  const licenseNumber = draft.licenseNumber.trim();
  const phone = draft.phone.trim();
  if (!email) errors.email = "Enter the clinician's email address.";
  else if (email.length > 254 || !EMAIL.test(email)) errors.email = "Enter a valid email address.";
  if (!firstName) errors.firstName = "Enter a first name.";
  else if (firstName.length > NAME_MAX) errors.firstName = `Maximum ${NAME_MAX} characters.`;
  if (!lastName) errors.lastName = "Enter a last name.";
  else if (lastName.length > NAME_MAX) errors.lastName = `Maximum ${NAME_MAX} characters.`;
  if (!draft.clinicalRole) errors.clinicalRole = "Choose a role.";
  if (!draft.clinicId) errors.clinicId = "Choose the clinic.";
  if (licenseNumber.length > LICENSE_MAX) errors.licenseNumber = `Maximum ${LICENSE_MAX} characters.`;
  if (phone && !phoneOk(phone)) errors.phoneNumber = "Enter a valid phone number with its country code (for example +971 50 123 4567).";
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    input: {
      email,
      firstName,
      lastName,
      clinicalRole: draft.clinicalRole,
      clinicId: draft.clinicId,
      ...(licenseNumber && { licenseNumber }),
      ...(draft.language && { language: draft.language }),
      ...(phone && { phoneNumber: phone }),
    },
  };
}
