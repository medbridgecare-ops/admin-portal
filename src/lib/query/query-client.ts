import { MutationCache, QueryClient } from '@tanstack/react-query';
import { toast } from '@/design-system';
import { describeError, isApiError } from '@/lib/api';

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: {
      /** Set to false when the screen words its own failures and a toast would contradict it. */
      errorToast?: boolean;
    };
  }
}

/**
 * A 422's messages are already shown on the form, so the toast does not repeat them.
 * For a 409 the API's keyed message says more than its summary line.
 */
function toastMessage(error: unknown): string {
  if (isApiError(error) && error.kind === 'validation') return 'Check the details and try again.';
  if (isApiError(error) && error.kind === 'conflict') {
    const first = Object.values(error.errors ?? {})[0]?.[0];
    if (first) return first;
  }
  return describeError(error);
}

/** Retry once, and only when no answer arrived or the server failed. Never on 4xx. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  return isApiError(error) && (error.kind === 'network' || error.kind === 'server');
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        if (mutation.meta?.errorToast === false) return;
        // A 401 ends the session, and the sign-in page explains that.
        if (isApiError(error) && error.kind === 'unauthenticated') return;
        toast.error(toastMessage(error), { id: 'mutation-error', duration: 6000 });
      },
    }),
    defaultOptions: {
      queries: {
        // Fetch only on explicit navigation or action (TD-6): no focus or reconnect refetch.
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        staleTime: 30_000,
        retry: shouldRetry,
      },
      mutations: { retry: false },
    },
  });
}

/**
 * Options for queries whose every request is written to the activity log as a view
 * (patients, allergies, medications, record history: API PT-6, CL-5, CL-7).
 * No retries, no background refetch, so the log only records views an admin made (DIS-5).
 */
export const auditedQueryOptions = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  refetchInterval: false,
  staleTime: 60_000,
} as const;
