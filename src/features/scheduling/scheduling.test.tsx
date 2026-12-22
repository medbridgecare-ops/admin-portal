import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import type { Administrator } from '@/features/auth/types';
import { apiUrl, fail, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import type { Visit } from './types';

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

// 10 June 2030 is a Monday, in British Summer Time: 08:00Z is 09:00 in London.
const visit = (overrides: Partial<Visit> = {}): Visit => ({
  id: 81,
  series_id: null,
  patient: { id: 3, full_legal_name: 'Margaret Okafor', preferred_name: null },
  caregivers: [{ id: 7, name: 'Sam Carter', cover_reason: null }],
  needs_cover: false,
  starts_at: '2030-06-10T08:00:00Z',
  ends_at: '2030-06-10T09:00:00Z',
  status: 'planned',
  cancelled_at: null,
  care_reports: [],
  ...overrides,
});

const patient = { id: 3, full_legal_name: 'Margaret Okafor', status: 'active' };
const assigned = [
  { id: 31, caregiver: { id: 7, name: 'Sam Carter' } },
  { id: 32, caregiver: { id: 8, name: 'Jo Bello' } },
];

/** The first wait in each test covers loading the page, which is slow under a full run. */
const slow = { timeout: 5000 };

let listQuery: URLSearchParams | undefined;
function withVisits(visits: Visit[]) {
  server.use(
    http.get(apiUrl('/admin/shifts'), ({ request }) => {
      listQuery = new URL(request.url).searchParams;
      return okPage(visits, { per_page: 100 });
    }),
    http.get(apiUrl('/admin/assignments'), () => okPage(assigned)),
  );
}

beforeEach(() => {
  listQuery = undefined;
  server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin)));
});

describe('schedule', () => {
  it('asks for one Monday-to-Sunday week, narrowed by the filters in the address', async () => {
    withVisits([visit()]);
    renderRoutes(routes, '/schedule?week=2030-06-12&patient=3&caregiver=7');
    await screen.findByRole('button', { name: /Margaret Okafor/ }, slow);
    expect(Object.fromEntries(listQuery!)).toMatchObject({
      'filter[from]': '2030-06-10',
      'filter[to]': '2030-06-16',
      'filter[patient_id]': '3',
      'filter[caregiver_id]': '7',
      sort: 'starts_at',
    });
  });

  it('places a visit on its UK date and shows its UK time', async () => {
    withVisits([visit({ starts_at: '2030-06-10T23:30:00Z', ends_at: '2030-06-11T00:30:00Z' })]);
    renderRoutes(routes, '/schedule?week=2030-06-10');
    const tuesday = await screen.findByRole('region', { name: 'Tue 11 Jun' }, slow);
    expect(within(tuesday).getByRole('button', { name: /00:30–01:30/ })).toBeInTheDocument();
    const monday = screen.getByRole('region', { name: 'Mon 10 Jun' });
    expect(within(monday).getByText('No visits')).toBeInTheDocument();
  });

  it('moves a week at a time', async () => {
    withVisits([]);
    const user = userEvent.setup();
    renderRoutes(routes, '/schedule?week=2030-06-10');
    await screen.findByRole('region', { name: 'Mon 10 Jun' }, slow);
    await user.click(screen.getByRole('button', { name: 'Next week' }));
    await waitFor(() => expect(listQuery?.get('filter[from]')).toBe('2030-06-17'));
  });

  it('lists visits needing cover, from every week, with the reason', async () => {
    withVisits([
      visit({
        needs_cover: true,
        caregivers: [{ id: 7, name: 'Sam Carter', cover_reason: 'unassigned' }],
      }),
    ]);
    const user = userEvent.setup();
    renderRoutes(routes, '/schedule?view=needs-cover');
    await user.click(await screen.findByRole('button', { name: /Margaret Okafor/ }, slow));
    expect(listQuery?.get('filter[needs_cover]')).toBe('1');
    expect(listQuery?.get('filter[from]')).toBeNull();
    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'Needs cover: no longer assigned to this patient',
    );
  });

  it.each(['in_progress', 'completed', 'cancelled'] as const)(
    'offers no changes to a visit that is %s',
    async (status) => {
      withVisits([visit({ status })]);
      const user = userEvent.setup();
      renderRoutes(routes, '/schedule?week=2030-06-10');
      await user.click(await screen.findByRole('button', { name: /Margaret Okafor/ }, slow));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).queryByRole('button', { name: 'Edit visit' })).not.toBeInTheDocument();
      expect(
        within(dialog).queryByRole('button', { name: 'Cancel visit' }),
      ).not.toBeInTheDocument();
    },
  );
});

describe('editing a visit', () => {
  async function edit(v: Visit) {
    let sent: unknown;
    withVisits([v]);
    server.use(
      http.patch(apiUrl('/admin/shifts/81'), async ({ request }) => {
        sent = await request.json();
        return ok(v, 'Visit updated successfully');
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/schedule?week=2030-06-10');
    await user.click(await screen.findByRole('button', { name: /Margaret Okafor/ }, slow));
    await user.click(await screen.findByRole('button', { name: 'Edit visit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit visit' });
    await within(dialog).findByLabelText('Jo Bello');
    return { user, dialog, sent: () => sent };
  }

  const setTime = async (
    user: ReturnType<typeof userEvent.setup>,
    input: HTMLElement,
    value: string,
  ) => {
    await user.clear(input);
    await user.type(input, value);
  };

  it('does not send caregivers when only the time changes for this and later visits', async () => {
    const { user, dialog, sent } = await edit(visit({ series_id: 5 }));
    await user.click(within(dialog).getByLabelText('This visit and the later ones in the series'));
    await setTime(user, within(dialog).getByLabelText(/^Ends/), '10:30');
    await user.click(within(dialog).getByRole('button', { name: 'Save visit' }));
    await waitFor(() =>
      expect(sent()).toEqual({ scope: 'this_and_later', start_time: '09:00', end_time: '10:30' }),
    );
  });

  it('does not send times when only the caregivers change', async () => {
    const { user, dialog, sent } = await edit(visit({ series_id: 5 }));
    await user.click(within(dialog).getByLabelText('Jo Bello'));
    await user.click(within(dialog).getByRole('button', { name: 'Save visit' }));
    await waitFor(() => expect(sent()).toEqual({ scope: 'this', caregiver_ids: [7, 8] }));
  });

  it('never sends a date for this and later visits', async () => {
    const { user, dialog, sent } = await edit(visit({ series_id: 5 }));
    await setTime(user, within(dialog).getByLabelText(/^Date/), '2030-06-12');
    await user.click(within(dialog).getByLabelText('This visit and the later ones in the series'));
    await user.click(within(dialog).getByLabelText('Jo Bello'));
    await user.click(within(dialog).getByRole('button', { name: 'Save visit' }));
    await waitFor(() => expect(sent()).toEqual({ scope: 'this_and_later', caregiver_ids: [7, 8] }));
  });

  it('sends nothing when nothing changed', async () => {
    const { user, dialog, sent } = await edit(visit());
    await user.click(within(dialog).getByRole('button', { name: 'Save visit' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent()).toBeUndefined();
  });

  it('keeps a caregiver who is no longer assigned in the list, so they can be taken off', async () => {
    const { dialog } = await edit(
      visit({ caregivers: [{ id: 9, name: 'Lee Park', cover_reason: 'deactivated' }] }),
    );
    expect(within(dialog).getByLabelText('Lee Park (account deactivated)')).toBeChecked();
  });
});

describe('cancelling a visit', () => {
  it('sends the chosen scope, only after confirmation', async () => {
    let sent: unknown;
    withVisits([visit({ series_id: 5 })]);
    server.use(
      http.post(apiUrl('/admin/shifts/81/cancellation'), async ({ request }) => {
        sent = await request.json();
        return ok(visit({ status: 'cancelled' }), '4 visits cancelled successfully');
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/schedule?week=2030-06-10');
    await user.click(await screen.findByRole('button', { name: /Margaret Okafor/ }, slow));
    await user.click(await screen.findByRole('button', { name: 'Cancel visit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Cancel visit' });
    expect(sent).toBeUndefined();
    await user.click(within(dialog).getByLabelText('This visit and the later ones in the series'));
    await user.click(within(dialog).getByRole('button', { name: 'Cancel visits' }));
    await waitFor(() => expect(sent).toEqual({ scope: 'this_and_later' }));
    expect(await screen.findByText('4 visits cancelled successfully')).toBeInTheDocument();
  });
});

describe('scheduling a visit', () => {
  async function open() {
    withVisits([]);
    server.use(http.get(apiUrl('/admin/patients/3'), () => ok(patient)));
    const user = userEvent.setup();
    const view = renderRoutes(routes, '/schedule/new?patient=3');
    await user.click(await screen.findByLabelText('Sam Carter', {}, slow));
    await user.type(screen.getByLabelText(/^Date/), '2030-06-10');
    await user.type(screen.getByLabelText(/^Starts/), '09:00');
    await user.type(screen.getByLabelText(/^Ends/), '10:00');
    return { user, ...view };
  }

  it('sends a one-off visit without a repeat', async () => {
    let sent: unknown;
    server.use(
      http.post(apiUrl('/admin/shifts'), async ({ request }) => {
        sent = await request.json();
        return ok(visit(), 'Visit scheduled successfully', { status: 201 });
      }),
    );
    const { user, router } = await open();
    await user.click(screen.getByRole('button', { name: 'Schedule visit' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/schedule'));
    expect(sent).toEqual({
      patient_id: 3,
      caregiver_ids: [7],
      date: '2030-06-10',
      start_time: '09:00',
      end_time: '10:00',
    });
  });

  it('sends weekdays and the last date for a weekly series with two caregivers', async () => {
    let sent: unknown;
    server.use(
      http.post(apiUrl('/admin/shifts'), async ({ request }) => {
        sent = await request.json();
        return ok(visit({ series_id: 5 }), '8 visits scheduled successfully', { status: 201 });
      }),
    );
    const { user } = await open();
    await user.click(screen.getByLabelText('Jo Bello'));
    await user.click(screen.getByLabelText('Repeat every week'));
    await user.click(screen.getByLabelText('Wednesday'));
    await user.click(screen.getByLabelText('Monday'));
    await user.type(screen.getByLabelText(/^Last date/), '2030-07-03');
    await user.click(screen.getByRole('button', { name: 'Schedule visits' }));
    await waitFor(() =>
      expect(sent).toMatchObject({
        caregiver_ids: [7, 8],
        repeat: { weekdays: [1, 3], until: '2030-07-03' },
      }),
    );
  });

  it('lists every clash, not just the first, and stays on the form', async () => {
    const conflicts = [
      'Sam Carter already has a visit on Mon 10 Jun 2030, 08:30 to 09:30.',
      'Sam Carter is on leave on Mon 17 Jun 2030.',
      'Sam Carter is on leave on Mon 24 Jun 2030.',
    ];
    server.use(
      http.post(apiUrl('/admin/shifts'), () => fail(422, 'Validation failed', { conflicts })),
    );
    const { user, router } = await open();
    await user.click(screen.getByRole('button', { name: 'Schedule visit' }));
    const alert = await screen.findByRole('alert');
    for (const conflict of conflicts) expect(alert).toHaveTextContent(conflict);
    expect(router.state.location.pathname).toBe('/schedule/new');
  });

  it('refuses an end time before the start without calling the API', async () => {
    const { user } = await open();
    await user.clear(screen.getByLabelText(/^Ends/));
    await user.type(screen.getByLabelText(/^Ends/), '08:00');
    await user.click(screen.getByRole('button', { name: 'Schedule visit' }));
    expect(
      await screen.findByText('The visit must end after it starts, on the same day.'),
    ).toBeInTheDocument();
  });

  it('does not search patients until a name is typed, because results are logged as views', async () => {
    let searches = 0;
    server.use(
      http.get(apiUrl('/admin/patients'), () => {
        searches += 1;
        return okPage([]);
      }),
    );
    renderRoutes(routes, '/schedule/new');
    await screen.findByLabelText('Find a patient', {}, slow);
    expect(searches).toBe(0);
  });
});
