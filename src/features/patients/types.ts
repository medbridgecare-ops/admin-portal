/** Matches `Patient` in openapi.yaml. Provisional field list (API DEC-15, IQ-12). */
export interface Patient {
  id: number;
  full_legal_name: string;
  preferred_name: string | null;
  /** Calendar date, `YYYY-MM-DD`. */
  date_of_birth: string;
  gender: string | null;
  phone: string | null;
  email: string | null;
  preferred_languages: string[];
  marital_status: string | null;
  living_arrangement: string | null;
  has_pets: boolean | null;
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  county: string | null;
  postcode: string | null;
  preferred_hospital_name: string | null;
  preferred_hospital_phone: string | null;
  /** These three are returned for one patient at a time, never in the list. */
  access_notes?: string | null;
  code_status?: string | null;
  advance_directive_location?: string | null;
  status: 'active' | 'deactivated';
  created_at: string;
}

export interface PatientInput {
  full_legal_name: string;
  preferred_name: string | null;
  date_of_birth: string;
  gender: string | null;
  phone: string | null;
  email: string | null;
  preferred_languages: string[];
  marital_status: string | null;
  living_arrangement: string | null;
  has_pets: boolean | null;
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  county: string | null;
  postcode: string | null;
  access_notes: string | null;
  preferred_hospital_name: string | null;
  preferred_hospital_phone: string | null;
  code_status: string | null;
  advance_directive_location: string | null;
}

export type PatientSort = 'full_legal_name' | 'date_of_birth' | 'created_at';
export type PatientFilter = 'status';

export type AllergyCategory = 'medication' | 'food' | 'environmental';

export interface Allergy {
  id: number;
  patient_id: number;
  substance: string;
  category: AllergyCategory;
  reaction: string | null;
  created_at: string;
}

export interface AllergyInput {
  substance: string;
  category: AllergyCategory;
  reaction: string | null;
}

export type SupportLevel = 'self_administers' | 'needs_reminders' | 'needs_assistance';

export interface Medication {
  id: number;
  patient_id: number;
  name: string;
  dosage: string;
  frequency: string;
  route: string;
  support_level: SupportLevel;
  created_at: string;
}

export interface MedicationInput {
  name: string;
  dosage: string;
  frequency: string;
  route: string;
  support_level: SupportLevel;
}

/** `GET /patients/{id}/medications` returns both, so they are always shown together (FR-PT-5). */
export interface ClinicalRecord {
  allergies: Allergy[];
  medications: Medication[];
}

export type { ActivityEntry } from '@/features/activity-log/types';

export const ALLERGY_CATEGORY_LABELS: Record<AllergyCategory, string> = {
  medication: 'Medication',
  food: 'Food',
  environmental: 'Environmental',
};

export const SUPPORT_LEVEL_LABELS: Record<SupportLevel, string> = {
  self_administers: 'Self-administers',
  needs_reminders: 'Needs reminders',
  needs_assistance: 'Needs assistance',
};

export interface ContactInput {
  full_name: string;
  relationship: string;
  phone: string;
  alternative_phone: string | null;
  email: string | null;
  address: string | null;
  is_decision_maker: boolean;
  is_family_update_recipient: boolean;
  is_billing_contact: boolean;
  emergency_priority: number | null;
}

export interface Contact extends ContactInput {
  id: number;
  patient_id: number;
  created_at: string;
}

export type DiagnosisType = 'primary' | 'secondary';

export interface DiagnosisInput {
  condition: string;
  type: DiagnosisType;
}

export interface Diagnosis extends DiagnosisInput {
  id: number;
  patient_id: number;
  created_at: string;
}

export const DIAGNOSIS_TYPE_LABELS: Record<DiagnosisType, string> = {
  primary: 'Primary',
  secondary: 'Secondary',
};

export type ProfessionalType = 'gp' | 'specialist';

export interface ProfessionalInput {
  type: ProfessionalType;
  full_name: string;
  speciality: string | null;
  organisation: string | null;
  phone: string;
}

export interface Professional extends ProfessionalInput {
  id: number;
  patient_id: number;
  created_at: string;
}

export const PROFESSIONAL_TYPE_LABELS: Record<ProfessionalType, string> = {
  gp: 'GP',
  specialist: 'Specialist',
};

export const ACTIVITY_LABELS = {
  bathing: 'Bathing',
  dressing: 'Dressing',
  toileting: 'Toileting',
  transferring: 'Transferring',
  continence: 'Continence',
  feeding: 'Feeding',
  telephone: 'Using the telephone',
  shopping: 'Shopping',
  food_preparation: 'Preparing food',
  housekeeping: 'Housekeeping',
  laundry: 'Laundry',
  transport: 'Transport',
  medication: 'Managing medication',
  finances: 'Managing finances',
} as const;
export type AssessedActivity = keyof typeof ACTIVITY_LABELS;

export const ACTIVITY_LEVEL_LABELS = {
  independent: 'Independent',
  needs_prompting: 'Needs prompting',
  partial_assistance: 'Partial assistance',
  total_care: 'Total care',
} as const;
export type ActivityLevel = keyof typeof ACTIVITY_LEVEL_LABELS;

export interface AssessmentInput {
  assessed_on: string;
  activities: Partial<Record<AssessedActivity, ActivityLevel>> | null;
  mobility_aids: string | null;
  falls_past_six_months: number | null;
  weight_bearing_status: string | null;
  dietary_restrictions: string | null;
  cognitive_status: string | null;
  behavioural_status: string | null;
  sensory_impairments: string | null;
}

export interface Assessment extends AssessmentInput {
  id: number;
  patient_id: number;
  recorded_by?: { id: number; name: string };
  created_at: string;
}
