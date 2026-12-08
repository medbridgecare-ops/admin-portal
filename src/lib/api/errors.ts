import type { ApiErrors } from './types';

export type ApiErrorKind =
  | 'network' // no response: offline, DNS, CORS refusal
  | 'unauthenticated' // 401
  | 'forbidden' // 403
  | 'not_found' // 404
  | 'conflict' // 409
  | 'csrf' // 419
  | 'validation' // 422
  | 'rate_limited' // 429
  | 'server' // 5xx or an unreadable response
  | 'unknown';

function kindFor(status: number): ApiErrorKind {
  if (status === 0) return 'network';
  if (status === 401) return 'unauthenticated';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 419) return 'csrf';
  if (status === 422) return 'validation';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'server';
  return 'unknown';
}

/**
 * A refused or failed API request. Tell cases apart by `status`/`kind` and the keys in
 * `errors`, never by `message` text (openapi.yaml, "Telling errors apart").
 */
export class ApiError extends Error {
  readonly status: number;
  readonly kind: ApiErrorKind;
  readonly errors: ApiErrors | null;
  /** Seconds to wait, from a 429's `Retry-After` header. */
  readonly retryAfter: number | null;

  constructor(
    status: number,
    message: string,
    errors: ApiErrors | null = null,
    retryAfter: number | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.kind = kindFor(status);
    this.errors = errors;
    this.retryAfter = retryAfter;
  }

  /** True when the API keyed this error, e.g. `hasKey('access_code')`. */
  hasKey(key: string): boolean {
    return Boolean(this.errors && key in this.errors);
  }

  /** First message for a key, if any. */
  messageFor(key: string): string | undefined {
    return this.errors?.[key]?.[0];
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** "a minute", "40 seconds", "3 minutes": how long a 429 asks to wait. */
export function describeWait(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return 'a minute';
  if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'}`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? 'a minute' : `${minutes} minutes`;
}

/** Plain-language text for errors a screen does not handle itself. */
export function describeError(error: unknown): string {
  if (!isApiError(error)) return 'Something went wrong. Please try again.';
  switch (error.kind) {
    case 'network':
      return 'Could not reach the server. Check your connection and try again.';
    case 'unauthenticated':
      return 'Your session has ended. Please sign in again.';
    case 'forbidden':
      return 'You do not have permission to do this.';
    case 'not_found':
      return 'This record could not be found. It may have been removed.';
    case 'csrf':
      return 'Your session needs refreshing. Please try again.';
    case 'rate_limited':
      return `Too many attempts. Wait ${describeWait(error.retryAfter)} and try again.`;
    case 'server':
      return 'The server had a problem. Please try again shortly.';
    default:
      return error.message || 'Something went wrong. Please try again.';
  }
}
