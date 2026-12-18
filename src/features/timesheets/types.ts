/** Matches the Hours schemas and `AttendanceRecord` in openapi.yaml. */
export type TimesheetStatus = 'open' | 'reviewed' | 'approved';

export interface TimesheetSummary {
  caregiver: { id: number; name: string };
  week_starts_on: string;
  week_ends_on: string;
  status: TimesheetStatus;
  reviewed_at: string | null;
  approved_at: string | null;
  visit_count: number;
  visits_worked: number;
  flagged_count: number;
  scheduled_minutes: number;
  worked_minutes: number;
}

export type VisitFlag =
  | 'added_as_cover'
  | 'no_clock_in'
  | 'missing_clock_out'
  | 'entered_by_hand'
  | 'clocked_in_early'
  | 'clocked_in_late'
  | 'clocked_out_early'
  | 'clocked_out_late';

export interface TimesheetVisit {
  shift_id: number;
  attendance_record_id: number | null;
  patient: { id: number; full_legal_name: string; preferred_name: string | null };
  scheduled_starts_at: string;
  scheduled_ends_at: string;
  clocked_in_at: string | null;
  clocked_out_at: string | null;
  scheduled_minutes: number;
  worked_minutes: number;
  cover_reason: string | null;
  flags: VisitFlag[];
}

export interface TimesheetDetail extends TimesheetSummary {
  visits: TimesheetVisit[];
  reopenings: { reason: string; reopened_by: { id: number; name: string }; created_at: string }[];
}

export interface WeeklyHours {
  week_starts_on: string;
  week_ends_on: string;
  totals: {
    caregiver_count: number;
    approved_count: number;
    recorded_minutes: number;
    approved_minutes: number;
  };
  caregivers: TimesheetSummary[];
}

export interface AttendanceRecord {
  id: number;
  caregiver: { id: number; name: string };
  clocked_in_at: string;
  clocked_out_at: string | null;
  recorded: {
    clock_in: unknown;
    clock_out: unknown;
  };
  adjustments: {
    clocked_in_at: string;
    clocked_out_at: string;
    reason: string;
    adjusted_by: { id: number; name: string };
    created_at: string;
  }[];
}

export interface TimeInput {
  clocked_in_at: string;
  clocked_out_at: string;
  reason: string;
}
