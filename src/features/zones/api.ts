import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ListParams } from '@/lib/api';
import type { Zone, ZoneInput, ZoneSort } from './types';

export const zoneKeys = {
  all: ['zones'] as const,
  list: (params: ListParams<ZoneSort>) => ['zones', 'list', params] as const,
  detail: (id: number) => ['zones', 'detail', id] as const,
};

/** The API's largest page. Zones are few; a page this size holds them all for now. */
export const ALL_ZONES = 100;

export function useZones(params: ListParams<ZoneSort>, { enabled = true } = {}) {
  return useQuery({
    queryKey: zoneKeys.list(params),
    queryFn: ({ signal }) => api.getPage<Zone>('/admin/service-areas', params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Every zone by name: the map's context while drawing, and the choices for a caregiver. */
export function useAllZones({ enabled = true } = {}) {
  return useZones({ perPage: ALL_ZONES, sort: [{ field: 'name', direction: 'asc' }] }, { enabled });
}

/** The zones a caregiver works in. */
export function useCaregiverZones(caregiverId: number, { enabled = true } = {}) {
  return useZones(
    {
      perPage: ALL_ZONES,
      sort: [{ field: 'name', direction: 'asc' }],
      filter: { caregiver_id: String(caregiverId) },
    },
    { enabled },
  );
}

export function useZone(id: number, { enabled = true } = {}) {
  return useQuery({
    queryKey: zoneKeys.detail(id),
    queryFn: ({ signal }) => api.get<Zone>(`/admin/service-areas/${id}`, { signal }),
    enabled,
  });
}

function useSaveZone() {
  const client = useQueryClient();
  return (zone: Zone) => {
    client.setQueryData(zoneKeys.detail(zone.id), zone);
    void client.invalidateQueries({ queryKey: ['zones', 'list'] });
  };
}

export function useCreateZone() {
  const save = useSaveZone();
  return useMutation({
    mutationFn: (input: ZoneInput) => api.post<Zone>('/admin/service-areas', input),
    onSuccess: save,
  });
}

export function useUpdateZone(id: number) {
  const save = useSaveZone();
  return useMutation({
    /** Send only what changes (openapi.yaml). */
    mutationFn: (changes: Partial<ZoneInput>) =>
      api.patch<Zone>(`/admin/service-areas/${id}`, changes),
    onSuccess: save,
  });
}

export function useRemoveZone(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete<null>(`/admin/service-areas/${id}`),
    onSuccess: () => {
      client.removeQueries({ queryKey: zoneKeys.detail(id) });
      void client.invalidateQueries({ queryKey: ['zones', 'list'] });
    },
  });
}

export interface CaregiverZones {
  caregiver_id: number;
  service_areas: { id: number; name: string }[];
}

/** Sets the caregiver's zones to exactly the list sent (ZN-5). */
export function useSetCaregiverZones(caregiverId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (zoneIds: number[]) =>
      api.put<CaregiverZones>(`/admin/caregivers/${caregiverId}/service-areas`, {
        service_area_ids: zoneIds,
      }),
    // Zones carry their caregiver IDs, so every zone query may now be out of date.
    onSuccess: () => void client.invalidateQueries({ queryKey: zoneKeys.all }),
  });
}
