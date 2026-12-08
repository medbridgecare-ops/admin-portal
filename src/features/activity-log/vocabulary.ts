/*
 * Words for the activity log. The API does not publish its action or subject-type names
 * (PQ-9), so these are copied from the API code as of 2026-12-08 (IMP-33). An action not
 * listed here still shows, with its raw name, and can be added when the API grows.
 */

export interface ActionInfo {
  /** Past tense; the "Who" column says who did it. */
  label: string;
  group: ActionGroup;
}

export const ACTION_GROUPS = [
  'Signing in',
  'Administrators',
  'Caregivers and access codes',
  'Patients',
  'Allergies and medication',
  'Assignments and leave',
  'Zones',
] as const;
export type ActionGroup = (typeof ACTION_GROUPS)[number];

export const ACTIONS: Record<string, ActionInfo> = {
  'auth.login': { label: 'Signed in to the portal', group: 'Signing in' },
  'auth.login_failed': { label: 'Failed to sign in to the portal', group: 'Signing in' },
  'auth.logout': { label: 'Signed out of the portal', group: 'Signing in' },
  'auth.recovery_code_used': { label: 'Signed in with a recovery code', group: 'Signing in' },
  'auth.two_factor_enabled': { label: 'Set up an authenticator app', group: 'Signing in' },
  'auth.password_set': { label: 'Set a password', group: 'Signing in' },
  'auth.caregiver_login': { label: 'Signed in to the app', group: 'Signing in' },
  'auth.caregiver_login_failed': { label: 'Failed to sign in to the app', group: 'Signing in' },
  'auth.caregiver_logout': { label: 'Signed out of the app', group: 'Signing in' },

  'admin.created': { label: 'Invited an administrator', group: 'Administrators' },
  'admin.deactivated': { label: 'Deactivated an administrator', group: 'Administrators' },
  'admin.reactivated': { label: 'Reactivated an administrator', group: 'Administrators' },
  'admin.two_factor_reset': {
    label: 'Reset an administrator’s second factor',
    group: 'Administrators',
  },

  'caregiver.created': { label: 'Added a caregiver', group: 'Caregivers and access codes' },
  'caregiver.updated': {
    label: 'Changed a caregiver’s details',
    group: 'Caregivers and access codes',
  },
  'caregiver.deactivated': {
    label: 'Deactivated a caregiver',
    group: 'Caregivers and access codes',
  },
  'caregiver.reactivated': {
    label: 'Reactivated a caregiver',
    group: 'Caregivers and access codes',
  },
  'access_code.issued': { label: 'Issued an access code', group: 'Caregivers and access codes' },
  'access_code.reissued': {
    label: 'Reissued an access code',
    group: 'Caregivers and access codes',
  },
  'access_code.revoked': { label: 'Revoked an access code', group: 'Caregivers and access codes' },

  'patient.created': { label: 'Registered a patient', group: 'Patients' },
  'patient.updated': { label: 'Changed a patient’s details', group: 'Patients' },
  'patient.viewed': { label: 'Viewed a patient', group: 'Patients' },
  'patient.deactivated': { label: 'Deactivated a patient', group: 'Patients' },
  'patient.reactivated': { label: 'Reactivated a patient', group: 'Patients' },

  'patient.allergy.added': { label: 'Added an allergy', group: 'Allergies and medication' },
  'patient.allergy.updated': { label: 'Changed an allergy', group: 'Allergies and medication' },
  'patient.allergy.removed': { label: 'Removed an allergy', group: 'Allergies and medication' },
  'patient.allergy.viewed': { label: 'Viewed an allergy', group: 'Allergies and medication' },
  'patient.medication.added': {
    label: 'Added a prescribed medication',
    group: 'Allergies and medication',
  },
  'patient.medication.updated': {
    label: 'Changed a prescribed medication',
    group: 'Allergies and medication',
  },
  'patient.medication.removed': {
    label: 'Removed a prescribed medication',
    group: 'Allergies and medication',
  },
  'patient.medication.viewed': {
    label: 'Viewed a prescribed medication',
    group: 'Allergies and medication',
  },

  'assignment.created': {
    label: 'Assigned a caregiver to a patient',
    group: 'Assignments and leave',
  },
  'assignment.ended': { label: 'Ended an assignment', group: 'Assignments and leave' },
  'leave.recorded': { label: 'Recorded leave', group: 'Assignments and leave' },

  'service_area.created': { label: 'Drew a zone', group: 'Zones' },
  'service_area.updated': { label: 'Changed a zone', group: 'Zones' },
  'service_area.removed': { label: 'Removed a zone', group: 'Zones' },
  'caregiver.service_areas_changed': { label: 'Changed a caregiver’s zones', group: 'Zones' },
};

/** Subject types from the API's morph map (AppServiceProvider). */
export const SUBJECT_TYPES: Record<string, string> = {
  patient: 'Patient',
  patient_allergy: 'Allergy',
  patient_medication: 'Prescribed medication',
  caregiver: 'Caregiver',
  administrator: 'Administrator',
  assignment: 'Assignment',
  leave_request: 'Leave',
  service_area: 'Zone',
  user: 'User account',
};

/** Field names in `metadata.fields` (changes record which fields changed, never values). */
export const FIELD_LABELS: Record<string, string> = {
  full_legal_name: 'full legal name',
  preferred_name: 'preferred name',
  date_of_birth: 'date of birth',
  gender: 'gender',
  phone: 'phone',
  email: 'email',
  substance: 'substance',
  category: 'category',
  reaction: 'reaction',
  name: 'name',
  dosage: 'dose',
  frequency: 'how often',
  route: 'how it is taken',
  support_level: 'support needed',
  boundary: 'outline',
};

/** `full_legal_name, phone` → `full legal name, phone`. */
export function fieldList(metadata: Record<string, unknown> | null): string {
  const fields = Array.isArray(metadata?.fields) ? (metadata.fields as string[]) : [];
  return fields.map((field) => FIELD_LABELS[field] ?? field.replace(/_/g, ' ')).join(', ');
}
