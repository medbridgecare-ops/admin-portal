import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { api } from '@/lib/api';
import { apiUrl, fail, ok } from '@/test/handlers';
import { server } from '@/test/server';
import { renderRoutes } from '@/test/render';
import type { Administrator } from './types';

const admin = (overrides: Partial<Administrator> = {}): Administrator => ({
  id: 1,
  user_id: 10,
  name: 'Ada Lovelace',
  email: 'ada@example.test',
  role: 'administrator',
  status: 'active',
  two_factor_enabled: true,
  created_at: '2026-12-01T09:00:00Z',
  ...overrides,
});

describe('session and guards', () => {
  it('sends a signed-out visitor to sign-in', async () => {
    server.use(http.get(apiUrl('/admin/auth/me'), () => fail(401, 'Unauthenticated')));
    const { router } = renderRoutes(routes, '/');
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'));
    expect(router.state.location.state).toEqual({ from: '/' });
  });

  it('shows the shell to a signed-in admin, with role and sign-out', async () => {
    server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin({ role: 'super_admin' }))));
    renderRoutes(routes, '/');
    expect(
      await screen.findByRole('heading', {
        name: /^Good (morning|afternoon|evening), Ada$/,
        level: 1,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Super admin').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /sign out/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /skip to main content/i })).toHaveAttribute(
      'href',
      '#main',
    );
  });

  it('ends the session when any request gets a 401, and clears cached data', async () => {
    server.use(
      http.get(apiUrl('/admin/auth/me'), () => ok(admin())),
      http.get(apiUrl('/admin/patients'), () => fail(401, 'Unauthenticated')),
    );
    const { router, client } = renderRoutes(routes, '/');
    await screen.findByRole('heading', {
      name: /^Good (morning|afternoon|evening), Ada$/,
      level: 1,
    });
    client.setQueryData(['patients', 1], { full_legal_name: 'Cached patient' });

    await api.getPage('/admin/patients', {}).catch(() => undefined);

    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'));
    expect(client.getQueryData(['patients', 1])).toBeUndefined();
  });

  it('signs out through the API and returns to sign-in', async () => {
    let loggedOut = false;
    server.use(
      http.get(apiUrl('/admin/auth/me'), () => ok(admin())),
      http.post(apiUrl('/admin/auth/logout'), () => {
        loggedOut = true;
        return ok(null);
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/');
    await screen.findByRole('heading', {
      name: /^Good (morning|afternoon|evening), Ada$/,
      level: 1,
    });
    await user.click(screen.getAllByRole('button', { name: /sign out/i })[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'));
    expect(loggedOut).toBe(true);
  });

  it('offers a retry when the session cannot be checked', async () => {
    server.use(http.get(apiUrl('/admin/auth/me'), () => fail(503, 'Service unavailable')));
    renderRoutes(routes, '/');
    expect(await screen.findByText('Could not check your session')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('sends an admin without permission to the no-access page', async () => {
    const { RequirePermission } = await import('./guards');
    server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin({ role: 'administrator' }))));
    const { router } = renderRoutes(
      [
        {
          path: '/administrators',
          element: <RequirePermission permission="administrators.manage" />,
          children: [{ index: true, element: <p>Admins</p> }],
        },
        { path: '/forbidden', element: <p>No access</p> },
      ],
      '/administrators',
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/forbidden'));
  });
});
