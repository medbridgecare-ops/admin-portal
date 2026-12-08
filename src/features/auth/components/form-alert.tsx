import { Notice } from '@/design-system';

/** A form-level error that just appeared, read out by screen readers. */
export function FormAlert({ title, message }: { title?: string; message: string | null }) {
  if (!message) return null;
  return (
    <Notice tone="critical" role="alert" title={title}>
      {message}
    </Notice>
  );
}
