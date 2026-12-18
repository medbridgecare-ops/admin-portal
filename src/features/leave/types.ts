/** Matches `LeaveRequest` in openapi.yaml. */
export type LeaveStatus = 'pending' | 'approved' | 'declined';

export interface Leave {
  id: number;
  caregiver: { id: number; name: string };
  /** Calendar dates (`YYYY-MM-DD`), both days included. */
  starts_on: string;
  ends_on: string;
  reason: string | null;
  status: LeaveStatus;
  /** False when an administrator recorded the leave. */
  requested_by_caregiver: boolean;
  /** Shown to the caregiver. Null unless declined, and on older declined requests. */
  decline_reason: string | null;
  decided_at: string | null;
  created_at: string;
}

/** A visit that has to be reassigned or cancelled before the leave can be approved. */
export interface AffectedVisit {
  id: number;
  starts_at: string;
  ends_at: string;
  patient: { id: number; full_legal_name: string; preferred_name: string | null };
}

export interface LeaveDetail extends Leave {
  affected_visits: AffectedVisit[];
}

/** Body of `POST /admin/leave-requests`. Recorded as approved straight away (API DEV-1). */
export interface LeaveInput {
  caregiver_id: number;
  starts_on: string;
  ends_on: string;
  reason?: string | null;
}

export type LeaveSort = 'starts_on' | 'created_at';
export type LeaveFilter = 'status' | 'caregiver_id';
