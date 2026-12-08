import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Button, Notice, SearchInput, Skeleton } from '@/design-system';
import { api, describeError } from '@/lib/api';
import type { Caregiver } from '../types';

export interface CaregiverPickerProps {
  /** Verb on each row's button, e.g. "Assign" or "Choose". */
  actionLabel: string;
  onChoose: (caregiver: Caregiver) => void;
  /** The caregiver whose action is in progress, to show a spinner on that row. */
  pendingId?: number | null;
  disabled?: boolean;
  /** Shown between the search box and the results, e.g. an error from the last choice. */
  children?: ReactNode;
}

/**
 * Search active caregivers and pick one (assignments, leave). Only active caregivers are
 * listed: the API refuses assignments and leave for deactivated ones.
 */
export function CaregiverPicker({
  actionLabel,
  onChoose,
  pendingId = null,
  disabled = false,
  children,
}: CaregiverPickerProps) {
  const [search, setSearch] = useState('');
  const results = useQuery({
    queryKey: ['caregivers', 'picker', search],
    queryFn: ({ signal }) =>
      api.getPage<Caregiver>(
        '/admin/caregivers',
        {
          search: search || undefined,
          perPage: 8,
          sort: [{ field: 'name', direction: 'asc' }],
          filter: { status: 'active' },
        },
        signal,
      ),
  });

  return (
    <div className="flex flex-col gap-4">
      <SearchInput
        label="Find a caregiver"
        placeholder="Name, email or phone"
        value={search}
        onSearch={setSearch}
      />
      {children}
      <div aria-live="polite" aria-busy={results.isFetching || undefined}>
        {results.isPending ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : results.isError ? (
          <Notice tone="critical">{describeError(results.error)}</Notice>
        ) : results.data.data.length === 0 ? (
          <p className="text-sm text-ink-muted">
            {search
              ? `No active caregivers match ‘${search}’.`
              : 'There are no active caregivers yet.'}
          </p>
        ) : (
          <ul
            aria-label="Caregivers"
            className="flex flex-col divide-y divide-line rounded-control border border-line"
          >
            {results.data.data.map((caregiver) => (
              <li key={caregiver.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{caregiver.name}</p>
                  <p className="truncate text-xs text-ink-muted">{caregiver.email}</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  pending={pendingId === caregiver.id}
                  disabled={disabled}
                  onClick={() => onChoose(caregiver)}
                  aria-label={`${actionLabel} ${caregiver.name}`}
                >
                  {actionLabel}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
