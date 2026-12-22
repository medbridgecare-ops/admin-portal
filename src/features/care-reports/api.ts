import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ListParams } from '@/lib/api';
import { auditedQueryOptions } from '@/lib/query/query-client';
import type { CareReport, CareReportSort, CareReportWithVersions } from './types';

/*
 * The list and a single report both log the patient as viewed (API CR-7), so they use
 * auditedQueryOptions: no retries, no background refetching (TD-6, DIS-5).
 */

export const careReportKeys = {
  all: ['care-reports'] as const,
  detail: (id: number) => ['care-reports', 'detail', id] as const,
  list: (params: ListParams<CareReportSort>) => ['care-reports', 'list', params] as const,
};

export function useCareReports(params: ListParams<CareReportSort>) {
  return useQuery({
    ...auditedQueryOptions,
    queryKey: careReportKeys.list(params),
    queryFn: ({ signal }) => api.getPage<CareReport>('/admin/care-reports', params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCareReport(id: number) {
  return useQuery({
    ...auditedQueryOptions,
    queryKey: careReportKeys.detail(id),
    queryFn: ({ signal }) =>
      api.get<CareReportWithVersions>(`/admin/care-reports/${id}`, { signal }),
  });
}

/** Approve (final), or return with a comment the caregiver will read. */
export function useDecideCareReport(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (decision: { approve: true } | { approve: false; comment: string }) =>
      decision.approve
        ? api.post<CareReportWithVersions>(`/admin/care-reports/${id}/approval`)
        : api.post<CareReportWithVersions>(`/admin/care-reports/${id}/return`, {
            comment: decision.comment,
          }),
    onSuccess: (report) => {
      // The response is the whole report, so showing the outcome is not another logged view.
      client.setQueryData(careReportKeys.detail(id), report);
      void client.invalidateQueries({ queryKey: ['care-reports', 'list'] });
      void client.invalidateQueries({ queryKey: ['shifts'] });
      void client.invalidateQueries({ queryKey: ['needs-attention'] });
    },
  });
}
