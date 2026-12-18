import { describeError, isApiError } from '@/lib/api';

/** The API's own explanation of a refused change, where it gave one. */
export function refusal(error: unknown): string {
  if (isApiError(error) && error.kind === 'validation') {
    const messages = Object.values(error.errors ?? {}).flat();
    if (messages.length > 0) return messages.join(' ');
  }
  return describeError(error);
}
