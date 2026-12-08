import { QueryClient } from '@tanstack/react-query';
import { isApiError } from '@/lib/api';

/** Retry once, and only when no answer arrived or the server failed. Never on 4xx. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  return isApiError(error) && (error.kind === 'network' || error.kind === 'server');
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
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
