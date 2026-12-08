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
  decided_at: string | null;
  created_at: string;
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
