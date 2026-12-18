import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { request } from '@/lib/api/client';
import { auditedQueryOptions } from '@/lib/query/query-client';
import type { NewVisitInput, Scope, Visit, VisitChanges } from './types';

export interface VisitQuery {
  page: number;
  patientId?: number;
  caregiverId?: number;
  from?: string;
  to?: string;
  needsCover?: boolean;
}

/**
 * Visits name their patients, so the API logs each patient on the page as viewed: audited
 * options apply, and neighbouring weeks are never prefetched (DIS-5).
 */
export function useVisits(query: VisitQuery) {
  return useQuery({
    ...auditedQueryOptions,
    queryKey: ['shifts', query],
    queryFn: ({ signal }) =>
      api.getPage<Visit>(
        '/admin/shifts',
        {
          page: query.page,
          perPage: query.needsCover ? 25 : 100,
          sort: [{ field: 'starts_at', direction: 'asc' }],
          filter: {
            patient_id: query.patientId?.toString(),
            caregiver_id: query.caregiverId?.toString(),
            from: query.from,
            to: query.to,
            needs_cover: query.needsCover ? '1' : undefined,
          },
        },
        signal,
      ),
  });
}

function useAfterVisitChange() {
  const client = useQueryClient();
  return (visit: Visit) => {
    // One change can touch a year of visits, so every cached week is out of date.
    void client.invalidateQueries({ queryKey: ['shifts'] });
    void client.invalidateQueries({ queryKey: ['leave', 'detail'] });
    void client.invalidateQueries({ queryKey: ['needs-attention'] });
    client.removeQueries({ queryKey: ['patients', 'history', visit.patient.id] });
  };
}

// These keep the envelope's `message`, which says how many visits were affected.

export function useScheduleVisits() {
  const after = useAfterVisitChange();
  return useMutation({
    mutationFn: (input: NewVisitInput) => request<Visit>('POST', '/admin/shifts', { body: input }),
    onSuccess: ({ data }) => after(data),
  });
}

export function useChangeVisit(id: number) {
  const after = useAfterVisitChange();
  return useMutation({
    mutationFn: (changes: VisitChanges) =>
      request<Visit>('PATCH', `/admin/shifts/${id}`, { body: changes }),
    onSuccess: ({ data }) => after(data),
  });
}

export function useCancelVisit(id: number) {
  const after = useAfterVisitChange();
  return useMutation({
    mutationFn: (scope: Scope) =>
      request<Visit>('POST', `/admin/shifts/${id}/cancellation`, { body: { scope } }),
    onSuccess: ({ data }) => after(data),
  });
}
