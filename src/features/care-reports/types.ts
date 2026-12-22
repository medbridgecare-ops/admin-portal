/** Matches `CareReport` in openapi.yaml (provisional: API IQ-19 to IQ-21). */
export type CareReportStatus = 'draft' | 'submitted' | 'returned' | 'approved';

export interface CareReportVersion {
  version: number;
  activities: string | null;
  observations: string | null;
  comments: string | null;
  submitted_at: string;
  /** Null while it waits for a decision. */
  decision: 'approved' | 'returned' | null;
  decision_comment: string | null;
  decided_at: string | null;
}

export interface CareReport {
  id: number;
  status: CareReportStatus;
  latest_version: number;
  caregiver: { id: number; name: string };
  shift: {
    id: number;
    starts_at: string;
    ends_at: string;
    patient: { id: number; full_legal_name: string; preferred_name: string | null };
  };
  created_at: string;
  updated_at: string;
  /** Oldest first. Only on a single report, not in the list. */
  versions?: CareReportVersion[];
}

export type CareReportWithVersions = CareReport & { versions: CareReportVersion[] };

export type CareReportSort = 'updated_at' | 'created_at';
export type CareReportFilter = 'status' | 'caregiver_id' | 'shift_id';

/** The three sections of a report, in the order a caregiver writes them. */
export const SECTIONS = [
  { key: 'activities', label: 'Care activities' },
  { key: 'observations', label: 'Observations' },
  { key: 'comments', label: 'Comments' },
] as const;
