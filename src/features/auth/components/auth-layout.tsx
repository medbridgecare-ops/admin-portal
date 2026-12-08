import { Check } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Wordmark } from '@/app/wordmark';
import { cn } from '@/design-system';
import { useDocumentTitle } from '@/lib/use-document-title';

export interface AuthStep {
  label: string;
  state: 'done' | 'current' | 'upcoming';
}

export interface AuthLayoutProps {
  title: string;
  description?: ReactNode;
  /** The sign-in sequence, shown on the rail. Leave out on single-page flows. */
  steps?: AuthStep[];
  children: ReactNode;
}

function StepList({ steps }: { steps: AuthStep[] }) {
  return (
    <ol aria-label="Sign-in steps" className="flex flex-col gap-1">
      {steps.map((step, index) => (
        <li
          key={step.label}
          aria-current={step.state === 'current' ? 'step' : undefined}
          className={cn(
            'flex min-h-10 items-center gap-3 rounded-control px-3 text-sm font-semibold',
            step.state === 'current' && 'bg-rail-raised text-rail-ink',
            step.state === 'done' && 'text-rail-ink',
            step.state === 'upcoming' && 'text-rail-muted',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'grid size-6 shrink-0 place-items-center rounded-pill border text-xs tabular-nums',
              step.state === 'current' && 'border-rail-focus text-rail-ink',
              step.state === 'done' && 'border-rail-ink bg-rail-ink text-rail',
              step.state === 'upcoming' && 'border-rail-muted',
            )}
          >
            {step.state === 'done' ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
          </span>
          {step.label}
          {step.state === 'done' ? <span className="sr-only">(done)</span> : null}
        </li>
      ))}
    </ol>
  );
}

/**
 * Sign-in and password screens. The ink rail from the signed-in shell is already here, so
 * signing in feels like one continuous place; the form sits alone on paper.
 */
export function AuthLayout({ title, description, steps, children }: AuthLayoutProps) {
  const current = steps?.findIndex((step) => step.state === 'current') ?? -1;
  useDocumentTitle(title);

  // When a step changes in place, move focus to its heading so screen readers announce it.
  // Not on first load: the browser's own page-load behaviour is right there.
  const heading = useRef<HTMLHeadingElement>(null);
  const shownTitle = useRef(title);
  useEffect(() => {
    if (shownTitle.current === title) return;
    shownTitle.current = title;
    heading.current?.focus();
  }, [title]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[20rem_1fr]">
      <aside
        data-surface="rail"
        className="flex items-center justify-between bg-rail px-6 py-4 lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:gap-10 lg:px-5 lg:py-8"
      >
        <div className="lg:px-3">
          <Wordmark />
        </div>
        {steps ? (
          <div className="hidden flex-1 lg:block">
            <StepList steps={steps} />
          </div>
        ) : (
          <div className="hidden flex-1 lg:block" />
        )}
        <p className="hidden px-3 text-xs leading-relaxed text-rail-muted lg:block">
          For Medbridge office staff. Every sign-in is recorded in the activity log.
        </p>
      </aside>

      <main id="main" className="flex justify-center px-6 py-10 sm:py-16 lg:items-center lg:py-12">
        <div className="flex w-full max-w-md flex-col gap-8">
          <header className="flex flex-col gap-2">
            {steps && current >= 0 ? (
              <p className="text-sm font-semibold text-ink-muted lg:hidden">
                Step {current + 1} of {steps.length}: {steps[current]!.label}
              </p>
            ) : null}
            <h1
              ref={heading}
              tabIndex={-1}
              className="text-2xl font-bold tracking-tight text-ink focus:outline-none"
            >
              {title}
            </h1>
            {description ? <div className="text-base text-ink-muted">{description}</div> : null}
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}
