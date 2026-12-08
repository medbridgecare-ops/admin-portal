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
