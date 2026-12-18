import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { auditedQueryOptions } from '@/lib/query/query-client';
import type {
  AttendanceRecord,
  TimeInput,
  TimesheetDetail,
  TimesheetVisit,
  WeeklyHours,
} from './types';

const keys = {
  week: (week: string) => ['timesheets', 'week', week] as const,
  detail: (caregiverId: number, week: string) =>
    ['timesheets', 'detail', caregiverId, week] as const,
  attendance: (shiftId: number) => ['timesheets', 'attendance', shiftId] as const,
};

const path = (caregiverId: number, week: string) =>
  `/admin/caregivers/${caregiverId}/timesheets/${week}`;

/** Every caregiver with visits in the week, with totals. Names no patients. */
export function useWeeklyHours(week: string) {
  return useQuery({
    queryKey: keys.week(week),
    queryFn: ({ signal }) => api.get<WeeklyHours>(`/admin/weekly-hours/${week}`, { signal }),
  });
}

/** Names the patient of every visit, so audited options apply (DIS-5). */
export function useTimesheet(caregiverId: number, week: string) {
  return useQuery({
    ...auditedQueryOptions,
    queryKey: keys.detail(caregiverId, week),
    queryFn: ({ signal }) => api.get<TimesheetDetail>(path(caregiverId, week), { signal }),
  });
}

/** Corrections made to a visit's times, with who made them and why. Loaded on request. */
export function useAttendance(shiftId: number, enabled: boolean) {
  return useQuery({
    ...auditedQueryOptions,
    enabled,
    queryKey: keys.attendance(shiftId),
    queryFn: ({ signal }) =>
      api.get<AttendanceRecord[]>(`/admin/shifts/${shiftId}/attendance`, { signal }),
  });
}

function useAfterStateChange() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ['timesheets', 'week'] });
    void client.invalidateQueries({ queryKey: ['needs-attention'] });
  };
}

export type StateChange =
  { action: 'review' } | { action: 'approval' } | { action: 'reopening'; reason: string };

export function useChangeTimesheet(caregiverId: number, week: string) {
  const client = useQueryClient();
  const after = useAfterStateChange();
  return useMutation({
    mutationFn: (change: StateChange) =>
      api.post<TimesheetDetail>(
        `${path(caregiverId, week)}/${change.action}`,
        change.action === 'reopening' ? { reason: change.reason } : undefined,
      ),
    onSuccess: (timesheet) => {
      // The response is the whole timesheet, so there is no second, logged read.
      client.setQueryData(keys.detail(caregiverId, week), timesheet);
      after();
    },
  });
}

/** Corrects a recorded time, or enters one where the caregiver never clocked in. */
export function useSaveTime(caregiverId: number, week: string, visit: TimesheetVisit) {
  const client = useQueryClient();
  const after = useAfterStateChange();
  return useMutation({
    mutationFn: (input: TimeInput) =>
      visit.attendance_record_id === null
        ? api.post<AttendanceRecord>(`/admin/shifts/${visit.shift_id}/attendance`, {
            caregiver_id: caregiverId,
            ...input,
          })
        : api.post<AttendanceRecord>(
            `/admin/attendance-records/${visit.attendance_record_id}/adjustments`,
            input,
          ),
    onSuccess: () => {
      // Flags, totals and status are the API's to work out, so the timesheet is read again.
      void client.invalidateQueries({ queryKey: keys.detail(caregiverId, week) });
      void client.invalidateQueries({ queryKey: keys.attendance(visit.shift_id) });
      after();
    },
  });
}
