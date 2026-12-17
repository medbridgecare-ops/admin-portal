import { Button, Checkbox, Notice, Skeleton } from '@/design-system';
import { useAssignments } from '@/features/assignments/api';
import { describeError } from '@/lib/api';

interface Option {
  id: number;
  name: string;
  note?: string;
}

/**
 * Checkboxes for who makes the visit: the patient's assigned caregivers, plus anyone already
 * on the visit being edited (who may no longer be assigned, and needs to be removable).
 */
export function CaregiverChoices({
  patientId,
  chosen,
  onChange,
  current = [],
  error,
}: {
  patientId: number;
  chosen: number[];
  onChange: (ids: number[]) => void;
  current?: Option[];
  error?: string | null;
}) {
  const assigned = useAssignments({ patientId, status: 'active', page: 1 });

  if (assigned.isPending) return <Skeleton className="h-16 w-full" />;
  if (assigned.isError) {
    return (
      <Notice
        tone="critical"
        title="Could not load the patient’s caregivers"
        action={
          <Button variant="secondary" size="sm" onClick={() => void assigned.refetch()}>
            Try again
          </Button>
        }
      >
        {describeError(assigned.error)}
      </Notice>
    );
  }

  const options = new Map<number, Option>(
    assigned.data.data.map(({ caregiver }) => [caregiver.id, caregiver]),
  );
  for (const option of current) options.set(option.id, option);

  return (
    <fieldset className="flex flex-col items-start gap-3">
      <legend className="mb-3 text-sm font-semibold text-ink">
        Caregivers <span className="text-xs font-normal text-ink-muted">Required</span>
      </legend>
      {options.size === 0 ? (
        <p className="text-sm text-ink-muted">
          No caregivers are assigned to this patient. Assign one on the patient’s record first.
        </p>
      ) : (
        [...options.values()].map((option) => (
          <Checkbox
            key={option.id}
            label={option.note ? `${option.name} (${option.note})` : option.name}
            checked={chosen.includes(option.id)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...chosen, option.id]
                  : chosen.filter((id) => id !== option.id),
              )
            }
          />
        ))
      )}
      {error ? (
        <p role="alert" className="text-xs font-semibold text-critical">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
