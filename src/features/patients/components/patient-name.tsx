import { ageFrom, formatCalendarDate } from '@/lib/format/dates';
import type { Patient } from '../types';

/** "Prefers Maggie" when a preferred name differs from the legal one. */
export function preferredNote(patient: Pick<Patient, 'full_legal_name' | 'preferred_name'>) {
  const preferred = patient.preferred_name?.trim();
  return preferred && preferred !== patient.full_legal_name ? `Prefers ${preferred}` : null;
}

/** "4 Jul 1941 (85)": date of birth with age in years on today's UK date. */
export function BirthDate({ date }: { date: string }) {
  return (
    <span className="tabular whitespace-nowrap">
      {formatCalendarDate(date)} <span className="text-ink-muted">({ageFrom(date)})</span>
    </span>
  );
}
