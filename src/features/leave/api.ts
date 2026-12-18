import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ListParams } from '@/lib/api';
import { auditedQueryOptions } from '@/lib/query/query-client';
import type { Leave, LeaveDetail, LeaveInput, LeaveSort } from './types';

export const leaveKeys = {
  all: ['leave'] as const,
  detail: (id: number) => ['leave', 'detail', id] as const,
  list: (params: ListParams<LeaveSort>) => ['leave', 'list', params] as const,
};

export function useLeave(params: ListParams<LeaveSort>) {
  return useQuery({
    queryKey: leaveKeys.list(params),
    queryFn: ({ signal }) => api.getPage<Leave>('/admin/leave-requests', params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useRecordLeave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: LeaveInput) => api.post<Leave>('/admin/leave-requests', input),
    onSuccess: () => void client.invalidateQueries({ queryKey: leaveKeys.all }),
  });
}

/** Names the patients of affected visits, and the API logs each as viewed (DIS-5). */
export function useLeaveRequest(id: number) {
  return useQuery({
    ...auditedQueryOptions,
    queryKey: leaveKeys.detail(id),
    queryFn: ({ signal }) => api.get<LeaveDetail>(`/admin/leave-requests/${id}`, { signal }),
  });
}

/** Approve, or decline with a reason the caregiver will see. */
export function useDecideLeave(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (decision: { approve: true } | { approve: false; reason: string }) =>
      decision.approve
        ? api.post<Leave>(`/admin/leave-requests/${id}/approval`)
        : api.post<Leave>(`/admin/leave-requests/${id}/decline`, { reason: decision.reason }),
    onSuccess: (leave) => {
      // Merged into the cached detail, so showing the outcome is not another logged view.
      client.setQueryData<LeaveDetail>(leaveKeys.detail(id), (current) =>
        current ? { ...current, ...leave } : current,
      );
      void client.invalidateQueries({ queryKey: ['leave', 'list'] });
      void client.invalidateQueries({ queryKey: ['needs-attention'] });
    },
  });
}
