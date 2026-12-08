import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import type { Administrator } from '@/features/auth/types';
import { apiUrl, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import { entryDetail } from './describe';
import type { ActivityEntry } from './types';
import { ACTIONS } from './vocabulary';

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

const entry = (overrides: Partial<ActivityEntry> = {}): ActivityEntry => ({
  id: 1,
  action: 'patient.updated',
  actor: { user_id: 10, name: 'Ada Lovelace' },
  subject_type: 'patient',
  subject_id: 12,
  metadata: { fields: ['full_legal_name', 'phone'] },
  ip_address: '203.0.113.5',
  created_at: '2026-07-01T08:30:00Z',
  ...overrides,
});

const entries = [
  entry(),
  entry({
    id: 2,
    action: 'auth.login_failed',
    actor: null,
    subject_type: null,
    subject_id: null,
    metadata: null,
  }),
  entry({
    id: 3,
    action: 'patient.allergy.added',
    subject_type: 'patient_allergy',
    subject_id: 4,
    metadata: { patient_id: 12 },
  }),
  entry({ id: 4, action: 'something.new', metadata: null, ip_address: null }),
];

beforeEach(() => {
  server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin)));
});

describe('activity log', () => {
  it('describes each entry in words, with links to the records', async () => {
    server.use(http.get(apiUrl('/admin/activity-log'), () => okPage(entries)));
    renderRoutes(routes, '/activity-log');
    const table = await screen.findByRole('table', { name: 'Activity log' });
    await within(table).findByText('Changed a patient’s details');
    const rows = within(table).getAllByRole('row');

    // UK summer time: 08:30 UTC is 09:30 in London.
    expect(within(rows[1]!).getByText('1 Jul 2026, 09:30')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('IP 203.0.113.5')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Changed: full legal name, phone')).toBeInTheDocument();
    expect(within(rows[1]!).getByRole('link', { name: 'Patient 12' })).toHaveAttribute(
      'href',
      '/patients/12',
    );

    expect(within(rows[2]!).getByText('Not signed in')).toBeInTheDocument();
    expect(
      within(rows[2]!).getByText('The email address matched no administrator account'),
    ).toBeInTheDocument();

    expect(within(rows[3]!).getByText('Allergy 4')).toBeInTheDocument();
    expect(within(rows[3]!).getByRole('link', { name: 'Patient 12' })).toBeInTheDocument();

    // An action the portal does not know yet still shows.
    expect(within(rows[4]!).getByText('something.new')).toBeInTheDocument();
  });

  it('sends filters to the API, newest first by default', async () => {
    const seen: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl('/admin/activity-log'), ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        return okPage([entry()]);
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/activity-log');
    await screen.findByText('Changed a patient’s details');
    expect(seen[0]!.get('sort')).toBe('-id');
    expect(seen[0]!.get('per_page') ?? seen[0]!.get('perPage')).toBe('50');

    await user.selectOptions(screen.getByLabelText('Action'), 'patient.viewed');
    await waitFor(() => expect(seen.at(-1)!.get('filter[action]')).toBe('patient.viewed'));
    await user.selectOptions(screen.getByLabelText('Record type'), 'caregiver');
    await waitFor(() => expect(seen.at(-1)!.get('filter[subject_type]')).toBe('caregiver'));
    await user.type(screen.getByLabelText('From'), '2026-12-01');
    await waitFor(() => expect(seen.at(-1)!.get('filter[from]')).toBe('2026-12-01'));
    await user.type(screen.getByLabelText('To'), '2026-11-01');
    expect(await screen.findByText('The end date is before the start date.')).toBeInTheDocument();
  });

  it('narrows to one person or one record from a row', async () => {
    const seen: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl('/admin/activity-log'), ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        return okPage([entry()]);
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/activity-log');
    await user.click(
      await screen.findByRole('button', { name: 'Show only activity by Ada Lovelace' }),
    );
    await waitFor(() => expect(seen.at(-1)!.get('filter[actor_id]')).toBe('10'));
    expect(await screen.findByText(/^By:/)).toHaveTextContent('By: Ada Lovelace');

    await user.click(screen.getByRole('button', { name: 'Show only activity for patient 12' }));
    await waitFor(() => {
      expect(seen.at(-1)!.get('filter[subject_type]')).toBe('patient');
      expect(seen.at(-1)!.get('filter[subject_id]')).toBe('12');
    });

    await user.click(screen.getByRole('button', { name: 'Show activity by everyone' }));
    await waitFor(() => expect(seen.at(-1)!.get('filter[actor_id]')).toBeNull());
    expect(router.state.location.search).toBe('?subject_type=patient&subject_id=12');
  });

  it('ignores filter values in the address that the API would refuse', async () => {
    const seen: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl('/admin/activity-log'), ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        return okPage([]);
      }),
    );
    renderRoutes(
      routes,
      '/activity-log?action=drop.tables&from=1%20Dec&actor_id=x&subject_type=patient',
    );
    expect(await screen.findByText('No activity matches these filters')).toBeInTheDocument();
    const sent = [...seen[0]!.keys()].filter((key) => key.startsWith('filter['));
    expect(sent).toEqual(['filter[subject_type]']);
  });

  it('is linked from the caregiver record', async () => {
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () =>
        ok({
          id: 7,
          user_id: 70,
          name: 'Sam Carter',
          email: 'sam@example.test',
          phone: '07700 900123',
          status: 'active',
          access_code_status: 'active',
          created_at: '2026-11-20T10:00:00Z',
        }),
      ),
      http.get(apiUrl('/admin/assignments'), () => okPage([])),
      http.get(apiUrl('/admin/leave-requests'), () => okPage([])),
    );
    renderRoutes(routes, '/caregivers/7');
    await screen.findByRole('heading', { name: 'Sam Carter' });
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Activity log' }),
    ).toHaveAttribute('href', '/activity-log?subject_type=caregiver&subject_id=7');
  });
});

describe('entry details', () => {
  it('words sign-in failures without guessing the cause', () => {
    const failed = entry({ action: 'auth.login_failed', actor: null, metadata: null });
    expect(entryDetail({ ...failed, subject_type: 'administrator', subject_id: 3 })).toBe(
      'Wrong password, or the account is deactivated',
    );
    expect(entryDetail({ ...failed, metadata: { step: 'second_factor' } })).toBe(
      'Refused at the authenticator code step',
    );
  });

  it('reads roles, recovery codes, leave dates and where a view happened', () => {
    expect(entryDetail(entry({ action: 'admin.created', metadata: { role: 'super_admin' } }))).toBe(
      'Role: Super admin',
    );
    expect(
      entryDetail(entry({ action: 'auth.recovery_code_used', metadata: { remaining: 1 } })),
    ).toBe('1 recovery code left');
    expect(
      entryDetail(
        entry({
          action: 'leave.recorded',
          metadata: { starts_on: '2026-12-22', ends_on: '2026-12-26' },
        }),
      ),
    ).toBe('22 – 26 Dec 2026');
    expect(entryDetail(entry({ action: 'patient.viewed', metadata: { via: 'list' } }))).toBe(
      'Shown in a list',
    );
  });

  it('has a label for every action group', () => {
    for (const [action, info] of Object.entries(ACTIONS)) {
      expect(info.label, action).not.toBe('');
    }
  });
});
