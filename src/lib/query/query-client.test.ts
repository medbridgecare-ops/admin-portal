import { QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { auditedQueryOptions, createQueryClient } from './query-client';

describe('query client', () => {
  it('does not refetch audited data when the window regains focus (DIS-5)', async () => {
    const client = createQueryClient();
    // As QueryClientProvider does: subscribes to focus and online events.
    client.mount();
    const queryFn = vi.fn().mockResolvedValue({ id: 1 });
    const observer = new QueryObserver(client, {
      queryKey: ['patients', 1],
      queryFn,
      ...auditedQueryOptions,
      staleTime: 0,
    });
    const unsubscribe = observer.subscribe(() => {});
    await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1));

    window.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('online'));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(queryFn).toHaveBeenCalledTimes(1);
    unsubscribe();
    client.unmount();
  });

  it('never retries audited queries, even after a server error', async () => {
    const client = createQueryClient();
    const queryFn = vi.fn().mockRejectedValue(new ApiError(500, 'Server error'));
    await client
      .fetchQuery({ queryKey: ['patients', 2], queryFn, ...auditedQueryOptions })
      .catch(() => undefined);
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it('does not retry ordinary queries on a 4xx', async () => {
    const client = createQueryClient();
    const queryFn = vi.fn().mockRejectedValue(new ApiError(422, 'Invalid'));
    const observer = new QueryObserver(client, { queryKey: ['caregivers'], queryFn });
    const unsubscribe = observer.subscribe(() => {});
    await vi.waitFor(() => expect(observer.getCurrentResult().isError).toBe(true));
    expect(queryFn).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
