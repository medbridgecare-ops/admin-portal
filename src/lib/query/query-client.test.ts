import { QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { toast } from '@/design-system';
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

describe('error toasts', () => {
  async function fail(error: Error, meta?: { errorToast: boolean }) {
    const spy = vi.spyOn(toast, 'error').mockReturnValue('id');
    spy.mockClear();
    const client = createQueryClient();
    await client
      .getMutationCache()
      .build(client, { mutationFn: () => Promise.reject(error), meta })
      .execute(undefined)
      .catch(() => undefined);
    const messages = spy.mock.calls.map(([message]) => message);
    spy.mockRestore();
    return messages;
  }

  it.each([
    [
      'a network failure',
      new ApiError(0, 'x'),
      'Could not reach the server. Check your connection and try again.',
    ],
    [
      'a server error',
      new ApiError(500, 'x'),
      'The server had a problem. Please try again shortly.',
    ],
    [
      'a 409',
      new ApiError(409, 'Action not allowed', { caregiver: ['Deactivated.'] }),
      'Deactivated.',
    ],
    [
      'a 422',
      new ApiError(422, 'Invalid', { phone: ['Enter a UK number.'] }),
      'Check the details and try again.',
    ],
  ])('shows one for %s', async (_name, error, message) => {
    expect(await fail(error)).toEqual([message]);
  });

  it('shows none for a 401', async () => {
    expect(await fail(new ApiError(401, 'Unauthenticated'))).toEqual([]);
  });

  it('shows none when the mutation opts out', async () => {
    expect(await fail(new ApiError(500, 'x'), { errorToast: false })).toEqual([]);
  });
});
