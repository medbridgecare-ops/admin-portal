import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ListParams } from '@/lib/api';
import type { Administrator, AdministratorSort, InviteInput } from './types';

export const administratorKeys = {
  all: ['administrators'] as const,
  list: (params: ListParams<AdministratorSort>) => ['administrators', 'list', params] as const,
};

export function useAdministrators(params: ListParams<AdministratorSort>) {
  return useQuery({
    queryKey: administratorKeys.list(params),
    queryFn: ({ signal }) => api.getPage<Administrator>('/admin/administrators', params, signal),
    placeholderData: keepPreviousData,
  });
}

/** The API has no single-administrator endpoint, so every change refreshes the lists. */
function useRefreshLists() {
  const client = useQueryClient();
  return () => void client.invalidateQueries({ queryKey: administratorKeys.all });
}

export function useInviteAdministrator() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (input: InviteInput) => api.post<Administrator>('/admin/administrators', input),
    onSuccess: refresh,
  });
}

export function useSetAdministratorActive() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      active
        ? api.delete<Administrator>(`/admin/administrators/${id}/deactivation`)
        : api.post<Administrator>(`/admin/administrators/${id}/deactivation`),
    onSuccess: refresh,
  });
}

export function useResetSecondFactor() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (id: number) => api.delete<Administrator>(`/admin/administrators/${id}/two-factor`),
    onSuccess: refresh,
  });
}
