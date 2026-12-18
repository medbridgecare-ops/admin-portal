import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, format, parseISO } from 'date-fns';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import type { Administrator } from '@/features/auth/types';
import type { Caregiver } from '@/features/caregivers/types';
import { ukToday } from '@/lib/format/dates';
import { apiUrl, fail, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import type { Leave } from './types';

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

const shift = (days: number) => format(addDays(parseISO(ukToday()), days), 'yyyy-MM-dd');

const leave = (overrides: Partial<Leave> = {}): Leave => ({
  id: 1,
  caregiver: { id: 7, name: 'Sam Carter' },
  starts_on: '2026-12-22',
  ends_on: '2026-12-26',
  reason: 'Annual leave',
  status: 'approved',
  requested_by_caregiver: false,
  decline_reason: null,
  decided_at: '2026-12-08T10:00:00Z',
  created_at: '2026-12-08T10:00:00Z',
  ...overrides,
});

beforeEach(() => {
  server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin)));
});

describe('leave list', () => {
  it('shows dates, days, status and who is away today', async () => {
    server.use(
      http.get(apiUrl('/admin/leave-requests'), () =>
        okPage([
          leave({ id: 1, starts_on: shift(-1), ends_on: shift(1) }),
          leave({ id: 2, caregiver: { id: 8, name: 'Jo Price' }, reason: null }),
        ]),
      ),
    );
    renderRoutes(routes, '/leave');
    const table = await screen.findByRole('table', { name: 'Leave' });
    await within(table).findByRole('link', { name: 'Jo Price' });
    const rows = within(table).getAllByRole('row');
    expect(within(rows[1]!).getByText('3 days')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('On leave today')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('22 – 26 Dec 2026')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('5 days')).toBeInTheDocument();
    expect(within(rows[2]!).queryByText('On leave today')).not.toBeInTheDocument();
    expect(within(rows[2]!).getByText('Not given')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Approved')).toBeInTheDocument();
    expect(within(rows[2]!).getByRole('link', { name: 'Jo Price' })).toHaveAttribute(
      'href',
      '/caregivers/8',
    );
  });

  it('filters by status and by caregiver from the address', async () => {
    const seen: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl('/admin/leave-requests'), ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        return okPage([leave()]);
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/leave?caregiver_id=7');
    const chip = (await screen.findByText(/^Caregiver:/)).closest('div')!;
    expect(await within(chip).findByRole('link', { name: 'Sam Carter' })).toHaveAttribute(
      'href',
      '/caregivers/7',
    );
    expect(seen[0]!.get('sort')).toBe('-starts_on');
    expect(seen[0]!.get('filter[caregiver_id]')).toBe('7');
    expect(screen.getByRole('link', { name: 'Record leave' })).toHaveAttribute(
      'href',
      '/leave/new?caregiver=7',
    );

    await user.selectOptions(screen.getByLabelText('Status'), 'approved');
    await waitFor(() => expect(seen.at(-1)!.get('filter[status]')).toBe('approved'));
    await user.click(screen.getByRole('button', { name: 'Show leave for every caregiver' }));
    await waitFor(() => expect(seen.at(-1)!.get('filter[caregiver_id]')).toBeNull());
    expect(router.state.location.search).toBe('?status=approved');
  });
});

describe('recording leave', () => {
  it('needs a caregiver and a valid range, then records and returns to the list', async () => {
    let sent: unknown;
    server.use(
      http.get(apiUrl('/admin/caregivers'), () => okPage([caregiver()])),
      http.post(apiUrl('/admin/leave-requests'), async ({ request }) => {
        sent = await request.json();
        return ok(leave({ reason: null }), 'Recorded', { status: 201 });
      }),
      http.get(apiUrl('/admin/leave-requests'), () => okPage([leave()])),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/leave/new');

    await user.type(await screen.findByLabelText(/^First day/), '2026-12-26');
    await user.type(screen.getByLabelText(/^Last day/), '2026-12-22');
    await user.click(screen.getByRole('button', { name: 'Record leave' }));
    expect(
      await screen.findByText('The last day must be the same as or after the first day.'),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^First day/));
    await user.type(screen.getByLabelText(/^First day/), '2026-12-22');
    await user.clear(screen.getByLabelText(/^Last day/));
    await user.type(screen.getByLabelText(/^Last day/), '2026-12-26');
    expect(screen.getByText(/5 days: Tue 22 Dec – Sat 26 Dec 2026/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record leave' }));
    expect(
      await screen.findByText('Choose the caregiver who is taking leave.'),
    ).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Choose Sam Carter' }));
    expect(screen.getByText('sam@example.test')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record leave' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/leave'));
    expect(sent).toEqual({
      caregiver_id: 7,
      starts_on: '2026-12-22',
      ends_on: '2026-12-26',
      reason: null,
    });
    expect(await screen.findByText('Leave recorded for Sam Carter')).toBeInTheDocument();
  });

  it('starts with the caregiver from their record and returns there', async () => {
    let sent: { caregiver_id?: number; reason?: string } = {};
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
      http.get(apiUrl('/admin/assignments'), () => okPage([])),
      http.get(apiUrl('/admin/leave-requests'), () => okPage([])),
      http.post(apiUrl('/admin/leave-requests'), async ({ request }) => {
        sent = (await request.json()) as typeof sent;
        return ok(leave(), 'Recorded', { status: 201 });
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/leave/new?caregiver=7');
    expect(await screen.findByText('sam@example.test')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^First day/), '2026-12-22');
    await user.type(screen.getByLabelText(/^Last day/), '2026-12-22');
    await user.type(screen.getByLabelText(/^Reason/), '  Annual leave ');
    await user.click(screen.getByRole('button', { name: 'Record leave' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/caregivers/7'));
    expect(sent.caregiver_id).toBe(7);
    expect(sent.reason).toBe('Annual leave');
  });

  it('will not use a deactivated caregiver from the address', async () => {
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver({ status: 'deactivated' }))),
      http.get(apiUrl('/admin/caregivers'), () => okPage([caregiver({ id: 9, name: 'Kim Lee' })])),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/leave/new?caregiver=7');
    expect(await screen.findByText('Sam Carter is deactivated')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Choose another caregiver' }));
    expect(await screen.findByRole('button', { name: 'Choose Kim Lee' })).toBeInTheDocument();
  });

  it('shows an overlap refusal on the first day', async () => {
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
      http.post(apiUrl('/admin/leave-requests'), () =>
        fail(422, 'Invalid', {
          starts_on: ['The caregiver already has approved leave on some of these days.'],
        }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/leave/new?caregiver=7');
    await screen.findByText('sam@example.test');
    await user.type(screen.getByLabelText(/^First day/), '2026-12-22');
    await user.type(screen.getByLabelText(/^Last day/), '2026-12-24');
    await user.click(screen.getByRole('button', { name: 'Record leave' }));
    expect(
      await screen.findByText('The caregiver already has approved leave on some of these days.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^First day/)).toHaveFocus();
  });

  it('lists every booked visit that blocks the leave, not just the first', async () => {
    const conflicts = [
      'The caregiver has a visit on Tue 22 Dec 2026, 09:00 to 10:00. Reassign or cancel it first.',
      'The caregiver has a visit on Wed 23 Dec 2026, 14:00 to 15:00. Reassign or cancel it first.',
    ];
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
      http.post(apiUrl('/admin/leave-requests'), () => fail(422, 'Invalid', { conflicts })),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/leave/new?caregiver=7');
    await screen.findByText('sam@example.test');
    await user.type(screen.getByLabelText(/^First day/), '2026-12-22');
    await user.type(screen.getByLabelText(/^Last day/), '2026-12-24');
    await user.click(screen.getByRole('button', { name: 'Record leave' }));
    const alert = await screen.findByRole('alert');
    for (const conflict of conflicts) expect(alert).toHaveTextContent(conflict);
  });
});

describe('leave on the caregiver record', () => {
  it('lists their leave and links to record more', async () => {
    const seen: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
      http.get(apiUrl('/admin/assignments'), () => okPage([])),
      http.get(apiUrl('/admin/leave-requests'), ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        return okPage([leave()], { total: 6 });
      }),
    );
    renderRoutes(routes, '/caregivers/7');
    const list = await screen.findByRole('list', { name: 'Leave for Sam Carter' });
    expect(within(list).getByText('22 – 26 Dec 2026')).toBeInTheDocument();
    expect(seen[0]!.get('filter[caregiver_id]')).toBe('7');
    expect(screen.getByRole('link', { name: 'Record leave' })).toHaveAttribute(
      'href',
      '/leave/new?caregiver=7',
    );
    expect(screen.getByRole('link', { name: 'See all 6 leave records' })).toHaveAttribute(
      'href',
      '/leave?caregiver_id=7',
    );
  });
});
