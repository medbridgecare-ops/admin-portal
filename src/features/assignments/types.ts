/** Matches `Assignment` in openapi.yaml: one patient and one caregiver (API section 2F). */
export interface Assignment {
  id: number;
  patient: { id: number; full_legal_name: string; preferred_name: string | null };
  caregiver: { id: number; name: string };
  status: 'active' | 'ended';
  created_at: string;
  ended_at: string | null;
}

export type AssignmentStatus = Assignment['status'];
