import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import type { Administrator } from '@/features/auth/types';
import { apiUrl, fail, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';

const me: Administrator = {
  id: 1,
  user_id: 10,
  name: 'Ada Lovelace',
  email: 'ada@example.test',
  role: 'super_admin',
  status: 'active',
  two_factor_enabled: true,
  created_at: '2026-12-01T09:00:00Z',
};

const other = (overrides: Partial<Administrator> = {}): Administrator => ({
  id: 2,
  user_id: 20,
  name: 'Grace Hopper',
  email: 'grace@example.test',
  role: 'administrator',
  status: 'active',
  two_factor_enabled: true,
  created_at: '2026-12-03T09:00:00Z',
  ...overrides,
});

beforeEach(() => {
  server.use(http.get(apiUrl('/admin/auth/me'), () => ok(me)));
});

describe('administrator list', () => {
  it('shows roles and statuses in words, and no actions on your own account', async () => {
    server.use(
      http.get(apiUrl('/admin/administrators'), () =>
        okPage([me, other({ two_factor_enabled: false, status: 'deactivated' })]),
      ),
    );
    renderRoutes(routes, '/administrators');
    const table = await screen.findByRole('table', { name: 'Administrators' });
    await within(table).findByText('Grace Hopper');
    const rows = within(table).getAllByRole('row');
    expect(within(rows[1]!).getByText('(you)')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Super admin')).toBeInTheDocument();
    expect(within(rows[1]!).queryByRole('button', { name: /Manage/ })).not.toBeInTheDocument();
    expect(within(rows[2]!).getByText('Not set up')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Deactivated')).toBeInTheDocument();
    expect(
      within(rows[2]!).getByRole('button', { name: 'Manage Grace Hopper' }),
    ).toBeInTheDocument();
  });

  it('sends search, role filter and sort to the API', async () => {
    const seen: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl('/admin/administrators'), ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        return okPage([me]);
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/administrators');
    await screen.findByText('(you)');
    expect(seen[0]!.get('sort')).toBe('-created_at');

    await user.selectOptions(screen.getByLabelText('Role'), 'super_admin');
    await waitFor(() => expect(seen.at(-1)!.get('filter[role]')).toBe('super_admin'));
    await user.type(screen.getByLabelText('Search administrators'), 'ada{Enter}');
    await waitFor(() => expect(seen.at(-1)!.get('search')).toBe('ada'));
    await user.click(screen.getByRole('button', { name: /^Role/ }));
    await waitFor(() => expect(seen.at(-1)!.get('sort')).toBe('role'));
    expect(router.state.location.search).toContain('role=super_admin');
  });

  it('is hidden from Administrators and their address is refused', async () => {
    server.use(
      http.get(apiUrl('/admin/auth/me'), () => ok({ ...me, role: 'administrator' })),
      http.get(apiUrl('/admin/patients'), () => okPage([])),
    );
    const { router } = renderRoutes(routes, '/administrators');
    expect(await screen.findByText('You do not have access to this page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/forbidden');
    expect(screen.queryByRole('link', { name: 'Administrators' })).not.toBeInTheDocument();
  });
});

describe('inviting an administrator', () => {
  it('checks fields, sends the invitation and returns to the list', async () => {
    let sent: unknown;
    server.use(
      http.post(apiUrl('/admin/administrators'), async ({ request }) => {
        sent = await request.json();
        return ok(other({ two_factor_enabled: false }), 'Invited', { status: 201 });
      }),
      http.get(apiUrl('/admin/administrators'), () => okPage([me])),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/administrators/new');
    await user.click(await screen.findByRole('button', { name: 'Send invitation' }));
    expect(await screen.findByText('Enter their full name.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Full name/), 'Grace Hopper');
    await user.type(screen.getByLabelText(/^Email/), 'grace@example.test');
    await user.selectOptions(screen.getByLabelText(/^Role/), 'super_admin');
    expect(screen.getByText(/plus inviting and managing administrators/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send invitation' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/administrators'));
    expect(sent).toEqual({
      name: 'Grace Hopper',
      email: 'grace@example.test',
      role: 'super_admin',
    });
    expect(await screen.findByText('Invitation sent to grace@example.test')).toBeInTheDocument();
  });

  it('puts the API’s refusal on the email field', async () => {
    server.use(
      http.post(apiUrl('/admin/administrators'), () =>
        fail(422, 'Invalid', { email: ['The email has already been taken.'] }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/administrators/new');
    await user.type(await screen.findByLabelText(/^Full name/), 'Grace Hopper');
    await user.type(screen.getByLabelText(/^Email/), 'grace@example.test');
    await user.click(screen.getByRole('button', { name: 'Send invitation' }));
    expect(await screen.findByText('The email has already been taken.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email/)).toHaveFocus();
  });
});

describe('managing an administrator', () => {
  async function openManage(admin: Administrator) {
    server.use(http.get(apiUrl('/admin/administrators'), () => okPage([me, admin])));
    const user = userEvent.setup();
    renderRoutes(routes, '/administrators');
    await user.click(await screen.findByRole('button', { name: `Manage ${admin.name}` }));
    return user;
  }

  it('deactivates after confirmation', async () => {
    let called = false;
    server.use(
      http.post(apiUrl('/admin/administrators/2/deactivation'), () => {
        called = true;
        return ok(other({ status: 'deactivated' }));
      }),
    );
    const user = await openManage(other());
    await user.click(screen.getByRole('button', { name: 'Deactivate administrator' }));
    const dialog = await screen.findByRole('dialog', { name: 'Deactivate Grace Hopper?' });
    expect(called).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate administrator' }));
    expect(await screen.findByText('Administrator deactivated')).toBeInTheDocument();
    expect(called).toBe(true);
  });

  it('reactivates a deactivated account', async () => {
    let called = false;
    server.use(
      http.delete(apiUrl('/admin/administrators/2/deactivation'), () => {
        called = true;
        return ok(other());
      }),
    );
    const user = await openManage(other({ status: 'deactivated' }));
    expect(screen.queryByRole('button', { name: 'Reset second factor' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reactivate administrator' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reactivate Grace Hopper?' });
    await user.click(within(dialog).getByRole('button', { name: 'Reactivate administrator' }));
    expect(await screen.findByText('Administrator reactivated')).toBeInTheDocument();
    expect(called).toBe(true);
  });

  it('explains an own-account refusal (409)', async () => {
    server.use(
      http.delete(apiUrl('/admin/administrators/2/two-factor'), () =>
        fail(409, 'Refused', { administrator: ['Ask another Super admin.'] }),
      ),
    );
    const user = await openManage(other());
    await user.click(screen.getByRole('button', { name: 'Reset second factor' }));
    const dialog = await screen.findByRole('dialog', { name: /Reset Grace Hopper/ });
    await user.click(within(dialog).getByRole('button', { name: 'Reset second factor' }));
    expect(
      await screen.findByText('You cannot do this to your own account. Ask another Super admin.'),
    ).toBeInTheDocument();
  });
});
