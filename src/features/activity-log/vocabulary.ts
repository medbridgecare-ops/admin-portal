/*
 * Words for the activity log. The API does not publish its action or subject-type names
 * (PQ-9), so these are copied from the API code as of 2026-12-17 (IMP-33). An action not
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
  'Contacts and care details',
  'Assignments and leave',
  'Schedule',
  'Hours and timesheets',
  'Care reports',
  'Zones',
  'Notice board',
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

  'patient.contact.added': { label: 'Added a contact', group: 'Contacts and care details' },
  'patient.contact.updated': { label: 'Changed a contact', group: 'Contacts and care details' },
  'patient.contact.removed': { label: 'Removed a contact', group: 'Contacts and care details' },
  'patient.contact.viewed': { label: 'Viewed a contact', group: 'Contacts and care details' },
  'patient.diagnosis.added': { label: 'Added a diagnosis', group: 'Contacts and care details' },
  'patient.diagnosis.updated': { label: 'Changed a diagnosis', group: 'Contacts and care details' },
  'patient.diagnosis.removed': { label: 'Removed a diagnosis', group: 'Contacts and care details' },
  'patient.diagnosis.viewed': { label: 'Viewed a diagnosis', group: 'Contacts and care details' },
  'patient.healthcare_professional.added': {
    label: 'Added a healthcare professional',
    group: 'Contacts and care details',
  },
  'patient.healthcare_professional.updated': {
    label: 'Changed a healthcare professional',
    group: 'Contacts and care details',
  },
  'patient.healthcare_professional.removed': {
    label: 'Removed a healthcare professional',
    group: 'Contacts and care details',
  },
  'patient.healthcare_professional.viewed': {
    label: 'Viewed a healthcare professional',
    group: 'Contacts and care details',
  },
  'patient.assessment.added': {
    label: 'Recorded an assessment',
    group: 'Contacts and care details',
  },
  'patient.assessment.viewed': {
    label: 'Viewed an assessment',
    group: 'Contacts and care details',
  },

  'assignment.created': {
    label: 'Assigned a caregiver to a patient',
    group: 'Assignments and leave',
  },
  'assignment.ended': { label: 'Ended an assignment', group: 'Assignments and leave' },
  'leave.recorded': { label: 'Recorded leave', group: 'Assignments and leave' },
  'leave.requested': { label: 'Asked for leave', group: 'Assignments and leave' },
  'leave.approved': { label: 'Approved a leave request', group: 'Assignments and leave' },
  'leave.declined': { label: 'Declined a leave request', group: 'Assignments and leave' },

  'shift.created': { label: 'Scheduled visits', group: 'Schedule' },
  'shift.updated': { label: 'Changed visits', group: 'Schedule' },
  'shift.cancelled': { label: 'Cancelled visits', group: 'Schedule' },

  'shift.clocked_in': { label: 'Clocked in to a visit', group: 'Hours and timesheets' },
  'shift.clocked_out': { label: 'Clocked out of a visit', group: 'Hours and timesheets' },
  'attendance.adjusted': { label: 'Corrected hours on a visit', group: 'Hours and timesheets' },
  'attendance.entered': { label: 'Entered hours for a visit', group: 'Hours and timesheets' },
  'timesheet.reviewed': { label: 'Marked a timesheet reviewed', group: 'Hours and timesheets' },
  'timesheet.approved': { label: 'Approved a timesheet', group: 'Hours and timesheets' },
  'timesheet.reopened': { label: 'Reopened a timesheet', group: 'Hours and timesheets' },
  'weekly_hours.exported': {
    label: 'Downloaded hours for payroll',
    group: 'Hours and timesheets',
  },

  'care_report.saved': { label: 'Saved a care report', group: 'Care reports' },
  'care_report.submitted': { label: 'Submitted a care report', group: 'Care reports' },
  'care_report.approved': { label: 'Approved a care report', group: 'Care reports' },
  'care_report.returned': { label: 'Returned a care report', group: 'Care reports' },

  'notice.posted': { label: 'Posted a notice', group: 'Notice board' },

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
  patient_assessment: 'Assessment',
  patient_contact: 'Contact',
  patient_diagnosis: 'Diagnosis',
  patient_healthcare_professional: 'Healthcare professional',
  caregiver: 'Caregiver',
  administrator: 'Administrator',
  assignment: 'Assignment',
  leave_request: 'Leave',
  shift: 'Visit',
  service_area: 'Zone',
  notice: 'Notice',
  care_report: 'Care report',
  timesheet: 'Timesheet',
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
  date: 'date',
  start_time: 'start time',
  end_time: 'end time',
  caregiver_ids: 'caregivers',
  preferred_languages: 'preferred languages',
  marital_status: 'marital status',
  living_arrangement: 'living arrangement',
  has_pets: 'pets in the home',
  address_line_1: 'address line 1',
  address_line_2: 'address line 2',
  city: 'town or city',
  access_notes: 'access notes',
  preferred_hospital_name: 'preferred hospital',
  preferred_hospital_phone: 'hospital phone',
  code_status: 'code status',
  advance_directive_location: 'where the advance directive is kept',
  full_name: 'name',
  alternative_phone: 'other phone',
  is_decision_maker: 'primary decision maker',
  is_family_update_recipient: 'receives family updates',
  is_billing_contact: 'billing contact',
  emergency_priority: 'emergency contact order',
  condition: 'condition',
  organisation: 'organisation',
  speciality: 'speciality',
};

/** `full_legal_name, phone` → `full legal name, phone`. */
export function fieldList(metadata: Record<string, unknown> | null): string {
  const fields = Array.isArray(metadata?.fields) ? (metadata.fields as string[]) : [];
  return fields.map((field) => FIELD_LABELS[field] ?? field.replace(/_/g, ' ')).join(', ');
}
