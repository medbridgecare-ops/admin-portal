import type { ReactNode } from 'react';
import { Button, Notice, Skeleton, TableStatusRow, Td, Tr } from '@/design-system';
import { describeError } from '@/lib/api';

export interface ListBodyProps<T> {
  columns: number;
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
  rows: T[] | undefined;
  renderRow: (row: T) => ReactNode;
  /** Shown when there are no rows. Say what is missing and what to do next. */
  empty: ReactNode;
}

/** Table body states shared by every list: loading rows, an error with retry, empty, rows. */
export function ListBody<T>({
  columns,
  isPending,
  error,
  onRetry,
  rows,
  renderRow,
  empty,
}: ListBodyProps<T>) {
  if (isPending) {
    return (
      <>
        {Array.from({ length: 4 }, (_, index) => (
          <Tr key={index} aria-hidden>
            {Array.from({ length: columns }, (__, cell) => (
              <Td key={cell}>
                <Skeleton className={cell === 0 ? 'h-4 w-40' : 'h-4 w-24'} />
              </Td>
            ))}
          </Tr>
        ))}
      </>
    );
  }
  if (error) {
    return (
      <TableStatusRow colSpan={columns}>
        <div className="p-4">
          <Notice
            tone="critical"
            title="Could not load this list"
            action={
              <Button variant="secondary" size="sm" onClick={onRetry}>
                Try again
              </Button>
            }
          >
            {describeError(error)}
          </Notice>
        </div>
      </TableStatusRow>
    );
  }
  if (!rows || rows.length === 0) {
    return <TableStatusRow colSpan={columns}>{empty}</TableStatusRow>;
  }
  return <>{rows.map(renderRow)}</>;
}
