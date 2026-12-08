import { LoaderCircle } from 'lucide-react';
import { cn } from '../cn';

export interface SpinnerProps {
  className?: string;
  /** Announced to screen readers. Omit when the surrounding control already says it is busy. */
  label?: string;
}

export function Spinner({ className, label }: SpinnerProps) {
  return (
    <span className={cn('inline-flex items-center', className)} role={label ? 'status' : undefined}>
      <LoaderCircle aria-hidden className="size-4 animate-spin" />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
