import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../cn';
import { Button } from './button';

export interface PaginationProps {
  page: number;
  lastPage: number;
  perPage: number;
  total: number;
  onPageChange: (page: number) => void;
  /** Noun for the count, e.g. "patients". */
  noun?: string;
  className?: string;
}

const fmt = new Intl.NumberFormat('en-GB');

export function Pagination({
  page,
  lastPage,
  perPage,
  total,
  onPageChange,
  noun = 'results',
  className,
}: PaginationProps) {
  const first = total === 0 ? 0 : (page - 1) * perPage + 1;
  const last = Math.min(page * perPage, total);
  return (
    <nav
      aria-label="Pagination"
      className={cn('flex flex-wrap items-center justify-between gap-3 text-sm', className)}
    >
      <p className="tabular text-ink-muted" aria-live="polite">
        {total === 0
          ? `No ${noun}`
          : `Showing ${fmt.format(first)}–${fmt.format(last)} of ${fmt.format(total)} ${noun}`}
      </p>
      {lastPage > 1 ? (
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
          >
            <ChevronLeft />
            Previous
          </Button>
          <span className="tabular px-1 text-ink-muted">
            Page {fmt.format(page)} of {fmt.format(lastPage)}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= lastPage}
          >
            Next
            <ChevronRight />
          </Button>
        </div>
      ) : null}
    </nav>
  );
}
