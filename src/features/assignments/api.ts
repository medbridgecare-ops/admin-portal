import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { auditedQueryOptions } from '@/lib/query/query-client';
import type { Assignment, AssignmentStatus } from './types';

export interface AssignmentFilter {
  patientId?: number;
  caregiverId?: number;
  status: AssignmentStatus;
  page: number;
}

/**
 * Assignments for one patient or one caregiver. The list returns patient names, so the API
 * logs each patient on the page as viewed (AS-5, DIS-15): audited options apply.
 */
export function useAssignments(filter: AssignmentFilter) {
  return useQuery({
    ...auditedQueryOptions,
    queryKey: ['assignments', filter],
    queryFn: ({ signal }) =>
      api.getPage<Assignment>(
        '/admin/assignments',
        {
          page: filter.page,
          perPage: 25,
          sort: [
            { field: filter.status === 'ended' ? 'ended_at' : 'created_at', direction: 'desc' },
          ],
          filter: {
            patient_id: filter.patientId?.toString(),
            caregiver_id: filter.caregiverId?.toString(),
            status: filter.status,
          },
        },
        signal,
      ),
    placeholderData: keepPreviousData,
  });
}

function useAfterAssignmentChange() {
  const client = useQueryClient();
  return (assignment: Assignment) => {
    client.removeQueries({ queryKey: ['assignments'] });
    client.removeQueries({ queryKey: ['patients', 'history', assignment.patient.id] });
  };
}

export function useAssign() {
  const after = useAfterAssignmentChange();
  return useMutation({
    mutationFn: (input: { patient_id: number; caregiver_id: number }) =>
      api.post<Assignment>('/admin/assignments', input),
    onSuccess: after,
  });
}

export function useEndAssignment() {
  const after = useAfterAssignmentChange();
  return useMutation({
    mutationFn: (id: number) => api.delete<Assignment>(`/admin/assignments/${id}`),
    onSuccess: after,
  });
}
