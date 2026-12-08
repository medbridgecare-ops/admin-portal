import { describeError, isApiError } from '@/lib/api';

export type SecondFactorOutcome =
  /** The 10-minute window after the password ended: start again (401 `errors.login`). */
  | { type: 'expired' }
  /** The account is on the other path: setup instead of challenge or the reverse (409). */
  | { type: 'wrong-step' }
  /** A wrong code (422 `errors.code` / `errors.recovery_code`): shown on the field. */
  | { type: 'field'; message: string }
  | { type: 'form'; message: string };

/** Sorts a two-factor endpoint's refusal into what the screen should do. */
export function classifySecondFactorError(
  error: unknown,
  field: 'code' | 'recovery_code',
): SecondFactorOutcome {
  if (isApiError(error)) {
    if (error.kind === 'unauthenticated') return { type: 'expired' };
    if (error.kind === 'conflict' && error.hasKey('two_factor')) return { type: 'wrong-step' };
    if (error.kind === 'validation') {
      const message = error.messageFor(field) ?? error.messageFor('code');
      if (message) {
        return {
          type: 'field',
          message:
            field === 'code'
              ? 'That code is not correct. Codes change every 30 seconds: enter the one your app shows now.'
              : 'That recovery code is not correct, or it has already been used.',
        };
      }
    }
  }
  return { type: 'form', message: describeError(error) };
}
