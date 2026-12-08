import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/design-system';

/** One titled panel on a record page (caregiver, patient, administrator). */
export function RecordSection({
  id,
  title,
  description,
  actions,
  className,
  children,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        'flex flex-col gap-4 rounded-surface border border-line bg-surface p-5 sm:p-6',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-[min(10rem,100%)] flex-1 flex-col gap-0.5">
          <h2 id={id} className="text-lg font-semibold text-ink">
            {title}
          </h2>
          {description ? <p className="text-sm text-ink-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** A term and value in a record's details list (`<dl>`). */
export function DetailRow({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
      <dt className="text-sm text-ink-muted sm:w-36 sm:shrink-0">{term}</dt>
      <dd className="min-w-0 text-sm [overflow-wrap:anywhere] text-ink">{children}</dd>
    </div>
  );
}

/** "Not recorded" for an empty optional value, so a blank is never mistaken for a value. */
export function OrNotRecorded({ value }: { value: string | null | undefined }) {
  return value ? <>{value}</> : <span className="text-ink-muted">Not recorded</span>;
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1 self-start text-sm font-semibold text-primary underline-offset-4 hover:underline"
    >
      <ChevronLeft aria-hidden className="size-4" />
      {children}
    </Link>
  );
}
