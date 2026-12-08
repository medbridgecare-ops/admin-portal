import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/design-system';

/**
 * A filter that came from a link or a row (a caregiver, a person, a record) rather than a
 * control in the filter bar. Shows what is filtered and removes it.
 */
export function FilterChip({
  label,
  children,
  removeLabel,
  onRemove,
}: {
  /** What is filtered, e.g. "Caregiver". */
  label: string;
  children: ReactNode;
  /** Accessible name of the remove button, e.g. "Show leave for every caregiver". */
  removeLabel: string;
  onRemove: () => void;
}) {
  return (
    <div className="flex min-h-10 items-center gap-2 rounded-control border border-line-strong bg-surface py-1 pr-1 pl-3 text-sm">
      <span>
        {label}: <span className="font-semibold">{children}</span>
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="px-2"
        aria-label={removeLabel}
        onClick={onRemove}
      >
        <X aria-hidden />
      </Button>
    </div>
  );
}
