import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { describeError, isApiError } from './errors';

/**
 * Copies a 422's keyed `errors` onto matching form fields. Returns the keys that matched no
 * field, so the caller can show them in a form-level message.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string[] {
  if (!isApiError(error) || !error.errors) return [];
  const unmatched: string[] = [];
  let focused = false;
  for (const [key, messages] of Object.entries(error.errors)) {
    const message = messages[0];
    if (!message) continue;
    if ((fields as readonly string[]).includes(key)) {
      setError(key as Path<T>, { type: 'server', message }, { shouldFocus: !focused });
      focused = true;
    } else {
      unmatched.push(message);
    }
  }
  return unmatched;
}

/**
 * Handles a failed form submission: keyed 422 messages go on their fields; anything else
 * becomes one form-level message. Returns that message, or null when every error found a field.
 */
export function formErrorFrom<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  const unmatched = applyServerErrors(error, setError, fields);
  if (unmatched[0]) return unmatched[0];
  if (isApiError(error) && error.kind === 'validation') return null;
  return describeError(error);
}
