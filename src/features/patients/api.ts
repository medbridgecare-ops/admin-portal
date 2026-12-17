import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ListParams } from '@/lib/api';
import { auditedQueryOptions } from '@/lib/query/query-client';
import type {
  ActivityEntry,
  Allergy,
  AllergyInput,
  Assessment,
  AssessmentInput,
  ClinicalRecord,
  Contact,
  ContactInput,
  Diagnosis,
  DiagnosisInput,
  Medication,
  Professional,
  ProfessionalInput,
  MedicationInput,
  Patient,
  PatientInput,
  PatientSort,
} from './types';

/*
 * Every patient read is written to the activity log as a view (API PT-6, CL-5, CL-7), so all
 * queries here use auditedQueryOptions: no retries, no background refetching (TD-6, DIS-5).
 */

export const patientKeys = {
  list: (params: ListParams<PatientSort>) => ['patients', 'list', params] as const,
  detail: (id: number) => ['patients', 'detail', id] as const,
  clinical: (id: number) => ['patients', 'clinical', id] as const,
  history: (id: number, page: number) => ['patients', 'history', id, page] as const,
};

export function usePatients(params: ListParams<PatientSort>) {
  return useQuery({
    ...auditedQueryOptions,
    queryKey: patientKeys.list(params),
    queryFn: ({ signal }) => api.getPage<Patient>('/admin/patients', params, signal),
    placeholderData: keepPreviousData,
  });
}

export function usePatient(id: number, enabled = true) {
  return useQuery({
    ...auditedQueryOptions,
    queryKey: patientKeys.detail(id),
    queryFn: ({ signal }) => api.get<Patient>(`/admin/patients/${id}`, { signal }),
    enabled,
  });
}

/** Allergies and prescribed medications in one request (one set of view entries). */
export function useClinicalRecord(id: number, enabled = true) {
  return useQuery({
    ...auditedQueryOptions,
    queryKey: patientKeys.clinical(id),
    queryFn: ({ signal }) =>
      api.get<ClinicalRecord>(`/admin/patients/${id}/medications`, { signal }),
    enabled,
  });
}

/** Loaded only when the admin asks: reading the history is itself logged as a view. */
export function usePatientHistory(id: number, page: number, enabled: boolean) {
  return useQuery({
    ...auditedQueryOptions,
    queryKey: patientKeys.history(id, page),
    queryFn: ({ signal }) =>
      api.getPage<ActivityEntry>(`/admin/patients/${id}/history`, { page, perPage: 20 }, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

function useAfterPatientChange(id?: number) {
  const client = useQueryClient();
  return (patient?: Patient) => {
    if (patient) client.setQueryData(patientKeys.detail(patient.id), patient);
    // Lists are refreshed the next time they are opened, not in the background (TD-6).
    client.removeQueries({ queryKey: ['patients', 'list'] });
    const target = patient?.id ?? id;
    if (target !== undefined) client.removeQueries({ queryKey: ['patients', 'history', target] });
  };
}

export function useRegisterPatient() {
  const after = useAfterPatientChange();
  return useMutation({
    mutationFn: (input: PatientInput) => api.post<Patient>('/admin/patients', input),
    onSuccess: (patient) => after(patient),
  });
}

export function useUpdatePatient(id: number) {
  const after = useAfterPatientChange(id);
  return useMutation({
    mutationFn: (changes: Partial<PatientInput>) =>
      api.patch<Patient>(`/admin/patients/${id}`, changes),
    onSuccess: (patient) => after(patient),
  });
}

export function useSetPatientActive(id: number) {
  const after = useAfterPatientChange(id);
  return useMutation({
    mutationFn: (active: boolean) =>
      active
        ? api.delete<Patient>(`/admin/patients/${id}/deactivation`)
        : api.post<Patient>(`/admin/patients/${id}/deactivation`),
    onSuccess: (patient) => after(patient),
  });
}

/**
 * Allergy and medication changes update the cached clinical record in place, so the page
 * does not re-read (and re-log) the whole list after each change.
 */
function useClinicalChange(patientId: number) {
  const client = useQueryClient();
  const after = useAfterPatientChange(patientId);
  return (update: (record: ClinicalRecord) => ClinicalRecord) => {
    client.setQueryData<ClinicalRecord>(patientKeys.clinical(patientId), (record) =>
      record ? update(record) : record,
    );
    after();
  };
}

const upsert = <T extends { id: number }>(items: T[], item: T) =>
  items.some((existing) => existing.id === item.id)
    ? items.map((existing) => (existing.id === item.id ? item : existing))
    : [...items, item];

export function useSaveAllergy(patientId: number) {
  const change = useClinicalChange(patientId);
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: Partial<AllergyInput> }) =>
      id === undefined
        ? api.post<Allergy>(`/admin/patients/${patientId}/allergies`, input)
        : api.patch<Allergy>(`/admin/patients/${patientId}/allergies/${id}`, input),
    onSuccess: (allergy) => change((r) => ({ ...r, allergies: upsert(r.allergies, allergy) })),
  });
}

export function useRemoveAllergy(patientId: number) {
  const change = useClinicalChange(patientId);
  return useMutation({
    mutationFn: (id: number) => api.delete(`/admin/patients/${patientId}/allergies/${id}`),
    onSuccess: (_, id) =>
      change((r) => ({ ...r, allergies: r.allergies.filter((item) => item.id !== id) })),
  });
}

export function useSaveMedication(patientId: number) {
  const change = useClinicalChange(patientId);
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: Partial<MedicationInput> }) =>
      id === undefined
        ? api.post<Medication>(`/admin/patients/${patientId}/medications`, input)
        : api.patch<Medication>(`/admin/patients/${patientId}/medications/${id}`, input),
    onSuccess: (medication) =>
      change((r) => ({ ...r, medications: upsert(r.medications, medication) })),
  });
}

export function useRemoveMedication(patientId: number) {
  const change = useClinicalChange(patientId);
  return useMutation({
    mutationFn: (id: number) => api.delete(`/admin/patients/${patientId}/medications/${id}`),
    onSuccess: (_, id) =>
      change((r) => ({ ...r, medications: r.medications.filter((item) => item.id !== id) })),
  });
}

/*
 * Contacts, diagnoses and healthcare professionals share one shape: a short, unpaginated list
 * that is read only when the admin opens it, and updated in place after a change.
 */

function recordList<T extends { id: number }, I>(
  segment: string,
  order: (a: T, b: T) => number = () => 0,
) {
  const key = (patientId: number) => ['patients', segment, patientId] as const;
  const path = (patientId: number) => `/admin/patients/${patientId}/${segment}`;

  function useChange(patientId: number) {
    const client = useQueryClient();
    const after = useAfterPatientChange(patientId);
    return (update: (items: T[]) => T[]) => {
      client.setQueryData<T[]>(key(patientId), (items) =>
        items ? update(items).sort(order) : items,
      );
      after();
    };
  }

  return {
    useList: (patientId: number) =>
      useQuery({
        ...auditedQueryOptions,
        queryKey: key(patientId),
        queryFn: ({ signal }) => api.get<T[]>(path(patientId), { signal }),
      }),
    useSave: (patientId: number) => {
      const change = useChange(patientId);
      return useMutation({
        mutationFn: ({ id, input }: { id?: number; input: Partial<I> }) =>
          id === undefined
            ? api.post<T>(path(patientId), input)
            : api.patch<T>(`${path(patientId)}/${id}`, input),
        onSuccess: (item) => change((items) => upsert(items, item)),
      });
    },
    useRemove: (patientId: number) => {
      const change = useChange(patientId);
      return useMutation({
        mutationFn: (id: number) => api.delete(`${path(patientId)}/${id}`),
        onSuccess: (_, id) => change((items) => items.filter((item) => item.id !== id)),
      });
    },
  };
}

/** As the API orders them: emergency contacts first, in the order they are called. */
const byCallingOrder = (a: Contact, b: Contact) =>
  (a.emergency_priority ?? Infinity) - (b.emergency_priority ?? Infinity) || a.id - b.id;

export const contacts = recordList<Contact, ContactInput>('contacts', byCallingOrder);
export const diagnoses = recordList<Diagnosis, DiagnosisInput>(
  'diagnoses',
  (a, b) => Number(b.type === 'primary') - Number(a.type === 'primary'),
);
export const professionals = recordList<Professional, ProfessionalInput>(
  'healthcare-professionals',
);

export function useAssessments(patientId: number, page: number) {
  return useQuery({
    ...auditedQueryOptions,
    queryKey: ['patients', 'assessments', patientId, page],
    queryFn: ({ signal }) =>
      api.getPage<Assessment>(
        `/admin/patients/${patientId}/assessments`,
        { page, perPage: 5 },
        signal,
      ),
    placeholderData: keepPreviousData,
  });
}

/** Assessments are append-only. A new one can belong on any page, so the pages are read again. */
export function useRecordAssessment(patientId: number) {
  const client = useQueryClient();
  const after = useAfterPatientChange(patientId);
  return useMutation({
    mutationFn: (input: AssessmentInput) =>
      api.post<Assessment>(`/admin/patients/${patientId}/assessments`, input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['patients', 'assessments', patientId] });
      after();
    },
  });
}
