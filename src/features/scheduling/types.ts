import type { CareReportStatus } from '@/features/care-reports/types';

/**
 * Matches `Shift` in openapi.yaml. Built against the API's working tree of 2026-12-17, before
 * the scheduling endpoints were committed (DIS-27). The interface calls a shift a "visit".
 */
export interface Visit {
  id: number;
  series_id: number | null;
  patient: { id: number; full_legal_name: string; preferred_name: string | null };
  caregivers: { id: number; name: string; cover_reason: CoverReason | null }[];
  needs_cover: boolean;
  starts_at: string;
  ends_at: string;
  status: VisitStatus;
  cancelled_at: string | null;
  /** Reports submitted at least once, one per caregiver. Drafts are not shown. */
  care_reports: { id: number; caregiver_id: number; status: CareReportStatus }[];
}

export type VisitStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';
export type CoverReason = 'deactivated' | 'unassigned' | 'access_revoked';
export type Scope = 'this' | 'this_and_later';

/** Dates and times are Europe/London, as the admin types them. The API converts to UTC. */
export interface NewVisitInput {
  patient_id: number;
  caregiver_ids: number[];
  date: string;
  start_time: string;
  end_time: string;
  repeat?: { weekdays: number[]; until: string };
}

export interface VisitChanges {
  scope: Scope;
  date?: string;
  start_time?: string;
  end_time?: string;
  caregiver_ids?: number[];
}

export const STATUS_LABELS: Record<VisitStatus, string> = {
  planned: 'Planned',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const COVER_REASONS: Record<CoverReason, string> = {
  deactivated: 'account deactivated',
  unassigned: 'no longer assigned to this patient',
  access_revoked: 'app access revoked',
};
