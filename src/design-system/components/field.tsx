import { createContext, useContext, useId, type ReactNode } from 'react';
import { cn } from '../cn';

interface FieldContextValue {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
  required: boolean;
}

const FieldContext = createContext<FieldContextValue | null>(null);

/** Read by Input, Textarea and Select to wire up ids, descriptions and validity. */
export function useFieldControl() {
  return useContext(FieldContext);
}

export interface FieldProps {
  label: ReactNode;
  /** Shown under the label. Keep it to one sentence. */
  hint?: ReactNode;
  error?: string;
  /** PRD: required versus optional is clear on every field, so both are labelled. */
  required?: boolean;
  /** Hide the "Required"/"Optional" tag, e.g. on a lone search or filter control. */
  hideRequirement?: boolean;
  className?: string;
  children: ReactNode;
}

export function Field({
  label,
  hint,
  error,
  required = false,
  hideRequirement = false,
  className,
  children,
}: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <FieldContext.Provider value={{ id, describedBy, invalid: Boolean(error), required }}>
      <div className={cn('flex flex-col gap-1.5', className)}>
        <label htmlFor={id} className="flex items-baseline gap-2 text-sm font-semibold text-ink">
          {label}
          {hideRequirement ? null : (
            <span className="text-xs font-normal text-ink-muted">
              {required ? 'Required' : 'Optional'}
            </span>
          )}
        </label>
        {hint ? (
          <p id={hintId} className="text-xs text-ink-muted">
            {hint}
          </p>
        ) : null}
        {children}
        {error ? (
          <p id={errorId} className="flex items-start gap-1.5 text-xs font-semibold text-critical">
            {error}
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  );
}
