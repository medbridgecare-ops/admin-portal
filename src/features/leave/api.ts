import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ListParams } from '@/lib/api';
import type { Leave, LeaveInput, LeaveSort } from './types';

export const leaveKeys = {
  all: ['leave'] as const,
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
