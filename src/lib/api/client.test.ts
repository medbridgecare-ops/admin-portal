import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { apiUrl, fail, ok, okPage } from '@/test/handlers';
import { server } from '@/test/server';
import { CSRF_COOKIE_URL } from './config';
import { api, ApiError, onUnauthenticated } from './index';

describe('api client', () => {
  it('unwraps data from the envelope and sends credentials-friendly headers', async () => {
    let accept: string | null = null;
    server.use(
      http.get(apiUrl('/admin/auth/me'), ({ request }) => {
        accept = request.headers.get('accept');
        return ok({ id: 1, name: 'Ada' });
      }),
    );
    await expect(api.get('/admin/auth/me')).resolves.toEqual({ id: 1, name: 'Ada' });
    expect(accept).toBe('application/json');
  });

  it('fetches the CSRF cookie before the first write and sends the decoded token', async () => {
    let header: string | null = null;
    server.use(
      http.post(apiUrl('/admin/auth/login'), ({ request }) => {
        header = request.headers.get('x-xsrf-token');
        return ok({ two_factor: 'challenge' });
      }),
    );
    await api.post('/admin/auth/login', { email: 'a@b.co', password: 'x' });
    expect(header).toBe('test-token=');
  });

  it('does not send the CSRF header on reads', async () => {
    let header: string | null = 'unset';
    server.use(
      http.get(apiUrl('/admin/patients'), ({ request }) => {
        header = request.headers.get('x-xsrf-token');
        return okPage([]);
      }),
    );
    await api.getPage('/admin/patients', {});
    expect(header).toBeNull();
  });

  it('refreshes the CSRF cookie and retries once after a 419', async () => {
    let calls = 0;
    let csrfCalls = 0;
    server.use(
      http.get(CSRF_COOKIE_URL, () => {
        csrfCalls += 1;
        document.cookie = `XSRF-TOKEN=fresh-${csrfCalls}; path=/`;
        return new HttpResponse(null, { status: 204 });
      }),
      http.post(apiUrl('/admin/auth/logout'), ({ request }) => {
        calls += 1;
        return request.headers.get('x-xsrf-token') === 'fresh-2'
          ? ok(null)
          : fail(419, 'CSRF token mismatch');
      }),
    );
    await expect(api.post('/admin/auth/logout')).resolves.toBeNull();
    expect(calls).toBe(2);
  });

  it('turns an error envelope into an ApiError keyed by errors', async () => {
    server.use(
      http.post(apiUrl('/admin/auth/login'), () =>
        fail(422, 'Validation failed', { credentials: ['These details do not match.'] }),
      ),
    );
    const error = await api.post('/admin/auth/login', {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.kind).toBe('validation');
    expect(apiError.hasKey('credentials')).toBe(true);
    expect(apiError.messageFor('credentials')).toBe('These details do not match.');
  });

  it('notifies listeners on 401', async () => {
    const listener = vi.fn();
    const unsubscribe = onUnauthenticated(listener);
    server.use(http.get(apiUrl('/admin/auth/me'), () => fail(401, 'Unauthenticated')));
    await expect(api.get('/admin/auth/me')).rejects.toMatchObject({ kind: 'unauthenticated' });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('reports a network failure as kind "network"', async () => {
    server.use(http.get(apiUrl('/admin/auth/me'), () => HttpResponse.error()));
    await expect(api.get('/admin/auth/me')).rejects.toMatchObject({ kind: 'network', status: 0 });
  });

  it('reports a non-JSON response as a server error', async () => {
    server.use(
      http.get(
        apiUrl('/admin/auth/me'),
        () => new HttpResponse('<html>Bad gateway</html>', { status: 502 }),
      ),
    );
    await expect(api.get('/admin/auth/me')).rejects.toMatchObject({ kind: 'server', status: 502 });
  });

  it('serialises list parameters for paginated endpoints', async () => {
    let search = '';
    server.use(
      http.get(apiUrl('/admin/caregivers'), ({ request }) => {
        search = new URL(request.url).search;
        return okPage([{ id: 1 }], { total: 1 });
      }),
    );
    const page = await api.getPage('/admin/caregivers', {
      page: 2,
      perPage: 25,
      search: ' smith ',
      sort: [{ field: 'name', direction: 'desc' }],
      filter: { status: 'active', role: undefined },
    });
    expect(page.meta.total).toBe(1);
    expect(new URLSearchParams(search).toString()).toBe(
      'page=2&per_page=25&search=smith&sort=-name&filter%5Bstatus%5D=active',
    );
  });
});
