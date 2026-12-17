import { useState } from 'react';
import { Button, Notice, SearchInput, Skeleton } from '@/design-system';
import { usePatients } from '@/features/patients/api';
import type { Patient } from '@/features/patients/types';
import { describeError } from '@/lib/api';
import { formatCalendarDate } from '@/lib/format/dates';

/**
 * Search active patients and pick one. Nothing is requested until the admin has typed a name,
 * because every patient a search returns is logged as viewed (DIS-5).
 */
export function PatientPicker({ onChoose }: { onChoose: (patient: Patient) => void }) {
  const [search, setSearch] = useState('');
  return (
    <div className="flex flex-col gap-4">
      <SearchInput
        label="Find a patient"
        placeholder="Name"
        value={search}
        onSearch={setSearch}
        debounceMs={600}
      />
      {search.trim() ? (
        <Results search={search.trim()} onChoose={onChoose} />
      ) : (
        <p className="text-sm text-ink-muted">
          Type a name to search. Patients shown are recorded as viewed in the activity log.
        </p>
      )}
    </div>
  );
}

function Results({ search, onChoose }: { search: string; onChoose: (patient: Patient) => void }) {
  const results = usePatients({
    search,
    perPage: 8,
    sort: [{ field: 'full_legal_name', direction: 'asc' }],
    filter: { status: 'active' },
  });
  if (results.isPending) return <Skeleton className="h-10 w-full" />;
  if (results.isError) return <Notice tone="critical">{describeError(results.error)}</Notice>;
  if (results.data.data.length === 0)
    return <p className="text-sm text-ink-muted">No active patients match ‘{search}’.</p>;
  return (
    <ul
      aria-label="Patients"
      className="flex flex-col divide-y divide-line rounded-control border border-line"
    >
      {results.data.data.map((patient) => (
        <li key={patient.id} className="flex items-center justify-between gap-3 px-3 py-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{patient.full_legal_name}</p>
            <p className="tabular text-xs text-ink-muted">
              Born {formatCalendarDate(patient.date_of_birth)}
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onChoose(patient)}
            aria-label={`Choose ${patient.full_legal_name}`}
          >
            Choose
          </Button>
        </li>
      ))}
    </ul>
  );
}
