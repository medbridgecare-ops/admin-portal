import type { InputHTMLAttributes, Ref, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '../cn';
import { useFieldControl } from './field';

export const controlStyles = cn(
  'w-full rounded-control border border-line-strong bg-surface px-3 text-sm text-ink',
  'placeholder:text-ink-muted',
  'disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-muted',
  'aria-invalid:border-critical aria-invalid:border-2',
);

/** Merges a control's own aria props with those its Field provides. */
function useControlProps(props: {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling';
  required?: boolean;
}) {
  const field = useFieldControl();
  return {
    id: props.id ?? field?.id,
    'aria-describedby':
      [field?.describedBy, props['aria-describedby']].filter(Boolean).join(' ') || undefined,
    'aria-invalid': props['aria-invalid'] ?? (field?.invalid || undefined),
    required: props.required ?? field?.required,
  };
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>;
}

export function Input({ className, ...props }: InputProps) {
  return (
    <input
      {...props}
      {...useControlProps(props)}
      className={cn(controlStyles, 'min-h-10', className)}
    />
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({ className, rows = 4, ...props }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      {...props}
      {...useControlProps(props)}
      className={cn(controlStyles, 'py-2 leading-normal', className)}
    />
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  ref?: Ref<HTMLSelectElement>;
}

/** Native select: reliable with keyboards, screen readers and form libraries. */
export function Select({ className, children, ...props }: SelectProps) {
  return (
    <select
      {...props}
      {...useControlProps(props)}
      className={cn(controlStyles, 'min-h-10 cursor-pointer pr-8', className)}
    >
      {children}
    </select>
  );
}

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  ref?: Ref<HTMLInputElement>;
}

export function Checkbox({ label, className, id, ...props }: CheckboxProps) {
  return (
    <label className={cn('inline-flex cursor-pointer items-start gap-2.5 text-sm', className)}>
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-[1.125rem] shrink-0 cursor-pointer accent-primary"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}
