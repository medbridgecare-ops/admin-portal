import { Notice } from '@/design-system';
import { isApiError } from '@/lib/api';

/** Every clash the API reported under `errors.conflicts` (double-bookings, leave, booked visits). */
export function conflictsFrom(error: unknown): string[] {
  return isApiError(error) ? (error.errors?.conflicts ?? []) : [];
}

export function ConflictNotice({ title, conflicts }: { title: string; conflicts: string[] }) {
  if (conflicts.length === 0) return null;
  return (
    <Notice tone="critical" role="alert" title={title}>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {conflicts.map((conflict, index) => (
          <li key={index}>{conflict}</li>
        ))}
      </ul>
    </Notice>
  );
}
