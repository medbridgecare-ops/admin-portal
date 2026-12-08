import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, type ListParams } from '@/lib/api';
import type { ActivityEntry, ActivitySort } from './types';

/** Reading the log is not itself logged, so this is an ordinary query (not TD-6). */
export function useActivityLog(params: ListParams<ActivitySort>) {
  return useQuery({
    queryKey: ['activity-log', params],
    queryFn: ({ signal }) => api.getPage<ActivityEntry>('/admin/activity-log', params, signal),
    placeholderData: keepPreviousData,
  });
}
