import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ListParams } from '@/lib/api';
import type { Caregiver, CaregiverInput, CaregiverSort, CaregiverWithCode } from './types';

export const caregiverKeys = {
  all: ['caregivers'] as const,
  list: (params: ListParams<CaregiverSort>) => ['caregivers', 'list', params] as const,
  detail: (id: number) => ['caregivers', 'detail', id] as const,
};

export function useCaregivers(params: ListParams<CaregiverSort>) {
  return useQuery({
    queryKey: caregiverKeys.list(params),
    queryFn: ({ signal }) => api.getPage<Caregiver>('/admin/caregivers', params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCaregiver(id: number, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: caregiverKeys.detail(id),
    queryFn: ({ signal }) => api.get<Caregiver>(`/admin/caregivers/${id}`, { signal }),
    enabled,
  });
}

/** The code is stripped before caching: it lives only in the component that shows it. */
function withoutCode({ access_code: _code, ...caregiver }: CaregiverWithCode): Caregiver {
  return caregiver;
}

/** After any change: store the new record and refresh lists, which may now sort or filter it differently. */
function useSaveCaregiver() {
  const client = useQueryClient();
  return (caregiver: Caregiver) => {
    client.setQueryData(caregiverKeys.detail(caregiver.id), caregiver);
    void client.invalidateQueries({ queryKey: ['caregivers', 'list'] });
  };
}

export function useCreateCaregiver() {
  const save = useSaveCaregiver();
  return useMutation({
    mutationFn: (input: CaregiverInput) => api.post<CaregiverWithCode>('/admin/caregivers', input),
    onSuccess: (result) => save(withoutCode(result)),
  });
}

export function useUpdateCaregiver(id: number) {
  const save = useSaveCaregiver();
  return useMutation({
    /** Send only what changed (openapi.yaml). */
    mutationFn: (changes: Partial<CaregiverInput>) =>
      api.patch<Caregiver>(`/admin/caregivers/${id}`, changes),
    onSuccess: save,
  });
}

export function useIssueCode(id: number) {
  const save = useSaveCaregiver();
  return useMutation({
    mutationFn: () => api.post<CaregiverWithCode>(`/admin/caregivers/${id}/access-code`),
    onSuccess: (result) => save(withoutCode(result)),
  });
}

export function useRevokeCode(id: number) {
  const save = useSaveCaregiver();
  return useMutation({
    mutationFn: () => api.delete<Caregiver>(`/admin/caregivers/${id}/access-code`),
    onSuccess: save,
  });
}

export function useSetCaregiverActive(id: number) {
  const save = useSaveCaregiver();
  return useMutation({
    mutationFn: (active: boolean) =>
      active
        ? api.delete<Caregiver>(`/admin/caregivers/${id}/deactivation`)
        : api.post<Caregiver>(`/admin/caregivers/${id}/deactivation`),
    onSuccess: save,
  });
}
