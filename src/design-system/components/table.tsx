import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cn } from '../cn';

/*
 * Ruled tables, like a chart on a paper record: row rules, no zebra, no cards.
 * Semantic <table> markup so screen readers announce headers and sort order.
 */

export interface TableProps extends HTMLAttributes<HTMLTableElement> {
  /** Names the table for assistive technology. */
  caption: string;
  /** Show the caption visually as well. */
  showCaption?: boolean;
}

export function Table({ caption, showCaption = false, className, children, ...props }: TableProps) {
  return (
    // A wide table scrolls sideways; keyboard users must be able to focus it to scroll (WCAG 2.1.1).
    // `relative` keeps hidden text (sr-only) inside the scroll area instead of widening the page.
    <div
      role="region"
      aria-label={caption}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a focusable scroll region
      tabIndex={0}
      className="relative w-full overflow-x-auto"
    >
      <table className={cn('w-full border-collapse text-left text-sm', className)} {...props}>
        <caption className={cn('text-left', showCaption ? 'pb-2 font-semibold' : 'sr-only')}>
          {caption}
        </caption>
        {children}
      </table>
    </div>
  );
}

export function THead({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn('border-b border-line-strong bg-sunken', className)} {...props} />;
}

export function TBody(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody {...props} />;
}

export function Tr({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('border-b border-line last:border-b-0', className)} {...props} />;
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope="col"
      className={cn(
        'px-4 py-2.5 text-xs font-semibold whitespace-nowrap text-ink-muted',
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('px-4 py-3 align-middle text-ink', className)} {...props} />;
}

export type SortDirection = 'asc' | 'desc';

export interface SortableThProps extends Omit<ThHTMLAttributes<HTMLTableCellElement>, 'onClick'> {
  children: ReactNode;
  /** Direction when this column is the active sort; undefined when it is not. */
  direction: SortDirection | undefined;
  onSort: (direction: SortDirection) => void;
  /** Direction used on first click; dates usually start newest first. */
  firstDirection?: SortDirection;
}

export function SortableTh({
  children,
  direction,
  onSort,
  firstDirection = 'asc',
  className,
  ...props
}: SortableThProps) {
  const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown;
  const next: SortDirection = direction ? (direction === 'asc' ? 'desc' : 'asc') : firstDirection;
  return (
    <Th
      aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none'}
      className={cn('p-0', className)}
      {...props}
    >
      <button
        type="button"
        onClick={() => onSort(next)}
        className={cn(
          'inline-flex w-full items-center gap-1.5 px-4 py-2.5 text-xs font-semibold whitespace-nowrap',
          direction ? 'text-ink' : 'text-ink-muted hover:text-ink',
        )}
      >
        {children}
        <Icon aria-hidden className="size-3.5" />
      </button>
    </Th>
  );
}

export interface TableStatusRowProps {
  colSpan: number;
  children: ReactNode;
}

/** A full-width row for loading, empty and error states inside a table body. */
export function TableStatusRow({ colSpan, children }: TableStatusRowProps) {
  return (
    <tr>
      <td colSpan={colSpan} className="p-0">
        {children}
      </td>
    </tr>
  );
}
