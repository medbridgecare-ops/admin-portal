import { ROLE_LABELS, type AdminRole } from '@/features/auth/types';
import { formatCalendarRange } from '@/lib/format/dates';
import type { ActivityEntry } from './types';
import { ACTIONS, fieldList, SUBJECT_TYPES } from './vocabulary';

export function actionLabel(action: string): string {
  return ACTIONS[action]?.label ?? action;
}

const VIA: Record<string, string> = {
  list: 'Shown in a list',
  'medication list': 'Shown with the medication list',
  'caregiver list': 'Shown in the caregiver app’s patient list',
  'caregiver app': 'Shown in the caregiver app',
  'assignment list': 'Shown in a list of assignments',
  'shift list': 'Shown in the schedule',
};

const text = (value: unknown) => (typeof value === 'string' ? value : null);
const id = (value: unknown) => (typeof value === 'number' ? value : null);

/** One line of extra detail from the entry's metadata, or null. Values are never logged. */
export function entryDetail(entry: ActivityEntry): string | null {
  const meta = entry.metadata;
  const fields = fieldList(meta);
  if (fields) return `Changed: ${fields}`;

  switch (entry.action) {
    case 'admin.created': {
      const role = text(meta?.role) as AdminRole | null;
      return role && ROLE_LABELS[role] ? `Role: ${ROLE_LABELS[role]}` : null;
    }
    case 'auth.login_failed':
      if (meta?.step === 'second_factor') return 'Refused at the authenticator code step';
      // AdminSessionController: no subject means the email matched no administrator account.
      return entry.subject_id === null
        ? 'The email address matched no administrator account'
        : 'Wrong password, or the account is deactivated';
    case 'auth.recovery_code_used': {
      const remaining = id(meta?.remaining);
      return remaining === null
        ? null
        : `${remaining} recovery ${remaining === 1 ? 'code' : 'codes'} left`;
    }
    case 'caregiver.service_areas_changed': {
      const added = Array.isArray(meta?.added) ? meta.added.length : 0;
      const removed = Array.isArray(meta?.removed) ? meta.removed.length : 0;
      const zones = (count: number) => (count === 1 ? '1 zone' : `${count} zones`);
      const parts = [
        added ? `Added ${zones(added)}` : null,
        removed ? `${added ? 'removed' : 'Removed'} ${zones(removed)}` : null,
      ].filter(Boolean);
      return parts.length > 0 ? parts.join(', ') : null;
    }
    case 'service_area.removed': {
      const count = Array.isArray(meta?.caregiver_ids) ? meta.caregiver_ids.length : 0;
      return count === 0
        ? null
        : `Taken off ${count === 1 ? '1 caregiver' : `${count} caregivers`}`;
    }
    case 'care_report.saved':
    case 'care_report.submitted':
    case 'care_report.approved':
    case 'care_report.returned': {
      const version = id(meta?.version);
      return version ? `Version ${version}` : null;
    }
    case 'leave.recorded': {
      const start = text(meta?.starts_on);
      const end = text(meta?.ends_on);
      return start && end ? formatCalendarRange(start, end) : null;
    }
  }

  const via = text(meta?.via);
  if (via) return VIA[via] ?? `Shown in: ${via}`;
  return null;
}

export interface RecordRef {
  type: string;
  id: number;
  /** "Patient 12" */
  label: string;
  /** Portal page for the record, when there is one. */
  to?: string;
}

const PAGES: Record<string, (id: number) => string> = {
  patient: (id) => `/patients/${id}`,
  caregiver: (id) => `/caregivers/${id}`,
  service_area: (id) => `/zones/${id}`,
  care_report: (id) => `/care-reports/${id}`,
};

export function recordRef(type: string, recordId: number): RecordRef {
  const page = PAGES[type];
  return {
    type,
    id: recordId,
    label: `${SUBJECT_TYPES[type] ?? type.replace(/_/g, ' ')} ${recordId}`,
    ...(page ? { to: page(recordId) } : {}),
  };
}

/** The entry's subject, if it has one. */
export function subjectOf(entry: ActivityEntry): RecordRef | null {
  return entry.subject_type && entry.subject_id !== null
    ? recordRef(entry.subject_type, entry.subject_id)
    : null;
}

/** Records the entry concerns besides its subject, from ids in the metadata. */
export function relatedOf(entry: ActivityEntry): RecordRef[] {
  const related: RecordRef[] = [];
  const patientId = id(entry.metadata?.patient_id);
  const caregiverId = id(entry.metadata?.caregiver_id);
  if (patientId !== null && entry.subject_type !== 'patient')
    related.push(recordRef('patient', patientId));
  if (caregiverId !== null && entry.subject_type !== 'caregiver')
    related.push(recordRef('caregiver', caregiverId));
  return related;
}

/** Who did it, when nobody was signed in. */
export function noActorLabel(entry: ActivityEntry): string {
  return entry.action.endsWith('login_failed') ? 'Not signed in' : 'System';
}
