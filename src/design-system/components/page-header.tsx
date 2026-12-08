import type { ReactNode } from 'react';
import { cn } from '../cn';

export interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** Small context above the title, such as a back link. */
  before?: ReactNode;
  className?: string;
}

export function PageHeader({ title, description, actions, before, className }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-2 border-b border-line pb-5', className)}>
      {before}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
          {description ? <p className="max-w-prose text-sm text-ink-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
      </div>
    </header>
  );
}
