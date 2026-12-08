import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import type { Administrator } from '@/features/auth/types';
import { apiUrl, fail, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import type { Caregiver } from './types';

const admin: Administrator = {
  id: 1,
  user_id: 10,
  name: 'Ada Lovelace',
  email: 'ada@example.test',
  role: 'administrator',
  status: 'active',
  two_factor_enabled: true,
  created_at: '2026-12-01T09:00:00Z',
};

const caregiver = (overrides: Partial<Caregiver> = {}): Caregiver => ({
  id: 7,
  user_id: 70,
  name: 'Sam Carter',
  email: 'sam@example.test',
  phone: '07700 900123',
  status: 'active',
  access_code_status: 'active',
  created_at: '2026-11-20T10:00:00Z',
  ...overrides,
});

beforeEach(() => {
  server.use(
    http.get(apiUrl('/admin/auth/me'), () => ok(admin)),
    http.get(apiUrl('/admin/assignments'), () => okPage([])),
    http.get(apiUrl('/admin/leave-requests'), () => okPage([])),
  );
});

describe('caregiver list', () => {
  it('shows caregivers with account and code status in words', async () => {
    server.use(
      http.get(apiUrl('/admin/caregivers'), () =>
        okPage(
          [
            caregiver(),
            caregiver({
              id: 8,
              name: 'Jo Price',
              status: 'deactivated',
              access_code_status: 'revoked',
            }),
          ],
          { total: 2 },
        ),
      ),
    );
    renderRoutes(routes, '/caregivers');
    await screen.findByRole('link', { name: 'Sam Carter' });
    const table = screen.getByRole('table', { name: 'Caregivers' });
    const rows = within(table).getAllByRole('row');
    expect(within(rows[1]!).getByRole('link', { name: 'Sam Carter' })).toHaveAttribute(
      'href',
      '/caregivers/7',
    );
    expect(within(rows[1]!).getByText('Code active')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Deactivated')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Code revoked')).toBeInTheDocument();
    expect(screen.getByText('Showing 1–2 of 2 caregivers')).toBeInTheDocument();
  });

  it('sends search, filter and sort to the API and keeps them in the address', async () => {
    const seen: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl('/admin/caregivers'), ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        return okPage([caregiver()]);
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/caregivers');
    await screen.findByRole('link', { name: 'Sam Carter' });
    expect(seen[0]!.get('sort')).toBe('-created_at');

    await user.selectOptions(screen.getByLabelText('Account status'), 'deactivated');
    await waitFor(() => expect(seen.at(-1)!.get('filter[status]')).toBe('deactivated'));
    await user.type(screen.getByLabelText('Search caregivers'), 'sam{Enter}');
    await waitFor(() => expect(seen.at(-1)!.get('search')).toBe('sam'));
    await user.click(screen.getByRole('button', { name: /^Name/ }));
    await waitFor(() => expect(seen.at(-1)!.get('sort')).toBe('name'));
    expect(router.state.location.search).toContain('status=deactivated');
  });

  it('explains an empty search and offers to clear it', async () => {
    server.use(http.get(apiUrl('/admin/caregivers'), () => okPage([])));
    const user = userEvent.setup();
    renderRoutes(routes, '/caregivers?search=zzz');
    expect(await screen.findByText('No caregivers match these filters')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]!);
    expect(await screen.findByText('No caregivers yet')).toBeInTheDocument();
  });

  it('offers a retry when the list cannot load', async () => {
    server.use(http.get(apiUrl('/admin/caregivers'), () => fail(503, 'Unavailable')));
    renderRoutes(routes, '/caregivers');
    // Server errors are retried once (IMP-3) before the error shows.
    expect(
      await screen.findByText('Could not load this list', {}, { timeout: 4000 }),
    ).toBeInTheDocument();
  });
});

describe('adding a caregiver', () => {
  it('checks fields, creates the caregiver and shows the code once', async () => {
    let sent: unknown;
    server.use(
      http.post(apiUrl('/admin/caregivers'), async ({ request }) => {
        sent = await request.json();
        return ok({ ...caregiver(), access_code: 'K7QP-M3XW-9HTD' }, 'Created', { status: 201 });
      }),
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
    );
    const user = userEvent.setup();
    const { router, client } = renderRoutes(routes, '/caregivers/new');
    await user.click(await screen.findByRole('button', { name: 'Add caregiver' }));
    expect(await screen.findByText('Enter a phone number.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Full name/), 'Sam Carter');
    await user.type(screen.getByLabelText(/^Email/), 'sam@example.test');
    await user.type(screen.getByLabelText(/^Mobile phone/), 'call me');
    await user.click(screen.getByRole('button', { name: 'Add caregiver' }));
    expect(await screen.findByText(/Enter a phone number using digits/)).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^Mobile phone/));
    await user.type(screen.getByLabelText(/^Mobile phone/), '07700 900123');
    await user.click(screen.getByRole('button', { name: 'Add caregiver' }));

    expect(await screen.findByText('K7QP-M3XW-9HTD')).toBeInTheDocument();
    expect(sent).toEqual({ name: 'Sam Carter', email: 'sam@example.test', phone: '07700 900123' });
    // The code is never cached.
    expect(
      JSON.stringify(
        client
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data),
      ),
    ).not.toContain('K7QP');

    const done = screen.getByRole('button', { name: 'Go to caregiver' });
    expect(done).toBeDisabled();
    await user.click(screen.getByLabelText(/I have given the code/));
    await user.click(done);
    await waitFor(() => expect(router.state.location.pathname).toBe('/caregivers/7'));
  });

  it('shows the API’s refusal on the field', async () => {
    server.use(
      http.post(apiUrl('/admin/caregivers'), () =>
        fail(422, 'Validation failed', { email: ['The email has already been taken.'] }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/caregivers/new');
    await user.type(await screen.findByLabelText(/^Full name/), 'Sam Carter');
    await user.type(screen.getByLabelText(/^Email/), 'sam@example.test');
    await user.type(screen.getByLabelText(/^Mobile phone/), '07700 900123');
    await user.click(screen.getByRole('button', { name: 'Add caregiver' }));
    expect(await screen.findByText('The email has already been taken.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('caregiver record', () => {
  it('revokes a code after confirming, and shows the new state', async () => {
    let revoked = false;
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
      http.delete(apiUrl('/admin/caregivers/7/access-code'), () => {
        revoked = true;
        return ok(caregiver({ access_code_status: 'revoked' }));
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/caregivers/7');
    await user.click(await screen.findByRole('button', { name: 'Revoke code' }));
    const dialog = await screen.findByRole('dialog', { name: /Revoke Sam Carter/ });
    expect(dialog).toHaveTextContent('even with their password');
    expect(revoked).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Revoke code' }));

    expect(await screen.findByRole('button', { name: 'Issue new code' })).toBeInTheDocument();
    expect(screen.getAllByText('Code revoked').length).toBeGreaterThan(0);
    expect(revoked).toBe(true);
  });

  it('reissues a code and shows it once in a dialog that needs acknowledging', async () => {
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
      http.post(apiUrl('/admin/caregivers/7/access-code'), () =>
        ok({ ...caregiver(), access_code: 'ABCD-EFGH-JKLM' }, 'Issued', { status: 201 }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/caregivers/7');
    await user.click(await screen.findByRole('button', { name: 'Reissue code' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Reissue code' }),
    );
    const reveal = await screen.findByRole('dialog', { name: "Sam Carter's new access code" });
    expect(within(reveal).getByText('ABCD-EFGH-JKLM')).toBeInTheDocument();
    expect(within(reveal).queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(
      screen.getByRole('dialog', { name: "Sam Carter's new access code" }),
    ).toBeInTheDocument();
    await user.click(within(reveal).getByLabelText(/I have given the code/));
    await user.click(within(reveal).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByText('ABCD-EFGH-JKLM')).not.toBeInTheDocument());
  });

  it('deactivates, then reactivates and explains a new code is needed', async () => {
    let current = caregiver();
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(current)),
      http.post(apiUrl('/admin/caregivers/7/deactivation'), () => {
        current = caregiver({ status: 'deactivated', access_code_status: 'revoked' });
        return ok(current);
      }),
      http.delete(apiUrl('/admin/caregivers/7/deactivation'), () => {
        current = caregiver({ status: 'active', access_code_status: 'revoked' });
        return ok(current);
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/caregivers/7');
    await user.click(await screen.findByRole('button', { name: 'Deactivate caregiver' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Deactivate caregiver',
      }),
    );
    expect(
      await screen.findByText(/cannot use the app while their account is deactivated/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Issue/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reactivate caregiver' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('need a new access code');
    await user.click(within(dialog).getByRole('button', { name: 'Reactivate caregiver' }));
    expect(await screen.findByRole('button', { name: 'Issue new code' })).toBeInTheDocument();
  });

  it('sends only the fields that changed', async () => {
    let sent: unknown;
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
      http.patch(apiUrl('/admin/caregivers/7'), async ({ request }) => {
        sent = await request.json();
        return ok(caregiver({ phone: '07700 900999' }));
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/caregivers/7');
    await user.click(await screen.findByRole('button', { name: 'Edit details' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit details' });
    const phone = within(dialog).getByLabelText(/^Mobile phone/);
    await user.clear(phone);
    await user.type(phone, '07700 900999');
    await user.click(within(dialog).getByRole('button', { name: 'Save details' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toEqual({ phone: '07700 900999' });
    expect(screen.getByText('07700 900999')).toBeInTheDocument();
  });

  it('explains a refused code issue for a deactivated caregiver (409)', async () => {
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver({ access_code_status: 'none' }))),
      http.post(apiUrl('/admin/caregivers/7/access-code'), () =>
        fail(409, 'Action not allowed', { caregiver: ['Deactivated.'] }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/caregivers/7');
    await user.click(await screen.findByRole('button', { name: 'Issue code' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Reactivate them before issuing a code',
    );
  });

  it('shows the not-found page for a missing caregiver', async () => {
    server.use(http.get(apiUrl('/admin/caregivers/99'), () => fail(404, 'Not found')));
    renderRoutes(routes, '/caregivers/99');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('lists the caregiver’s patients from their assignments', async () => {
    let query: URLSearchParams | undefined;
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
      http.get(apiUrl('/admin/assignments'), ({ request }) => {
        query = new URL(request.url).searchParams;
        return okPage([
          {
            id: 31,
            patient: { id: 3, full_legal_name: 'Margaret Okafor', preferred_name: null },
            caregiver: { id: 7, name: 'Sam Carter' },
            status: 'active',
            created_at: '2026-11-05T10:00:00Z',
            ended_at: null,
          },
        ]);
      }),
    );
    renderRoutes(routes, '/caregivers/7');
    expect(await screen.findByRole('link', { name: 'Margaret Okafor' })).toHaveAttribute(
      'href',
      '/patients/3',
    );
    expect(query?.get('filter[caregiver_id]')).toBe('7');
    expect(query?.get('filter[status]')).toBe('active');
  });
});
