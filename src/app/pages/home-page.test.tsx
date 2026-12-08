import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import type { ActivityEntry } from '@/features/activity-log/types';
import type { Administrator } from '@/features/auth/types';
import { apiUrl, fail, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import { recentRecords } from './home-page';

const admin = (role: Administrator['role']): Administrator => ({
  id: 1,
  user_id: 10,
  name: 'Ada Lovelace',
  email: 'ada@example.test',
  role,
  status: 'active',
  two_factor_enabled: true,
  created_at: '2026-12-01T09:00:00Z',
});

let nextId = 100;
const entry = (overrides: Partial<ActivityEntry>): ActivityEntry => ({
  id: nextId--,
  action: 'patient.updated',
  actor: { user_id: 10, name: 'Ada Lovelace' },
  subject_type: 'patient',
  subject_id: 12,
  metadata: null,
  ip_address: null,
  created_at: '2026-12-08T10:00:00Z',
  ...overrides,
});

describe('home page', () => {
  it('lists the modules the admin can use, with their main task', async () => {
    server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin('administrator'))));
    renderRoutes(routes, '/');
    await screen.findByRole('heading', { level: 1, name: /, Ada$/ });
    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: 'Patients' })).toHaveAttribute(
      'href',
      '/patients',
    );
    expect(within(main).getByRole('link', { name: 'Register patient' })).toHaveAttribute(
      'href',
      '/patients/new',
    );
    expect(within(main).getByRole('link', { name: 'Record leave' })).toBeInTheDocument();
    // Administrators are for Super admins only.
    expect(within(main).queryByRole('link', { name: 'Administrators' })).not.toBeInTheDocument();
    expect(
      within(main).queryByRole('link', { name: 'Invite administrator' }),
    ).not.toBeInTheDocument();
  });

  it('shows Super admins the administrators module', async () => {
    server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin('super_admin'))));
    renderRoutes(routes, '/');
    const main = await screen.findByRole('main');
    expect(
      await within(main).findByRole('link', { name: 'Invite administrator' }),
    ).toBeInTheDocument();
  });

  it('lists the records you last worked on, asking only for your own activity', async () => {
    const seen: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl('/admin/auth/me'), () => ok(admin('administrator'))),
      http.get(apiUrl('/admin/activity-log'), ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        return okPage([
          entry({ action: 'auth.login', subject_type: 'administrator', subject_id: 1 }),
          entry({ action: 'caregiver.updated', subject_type: 'caregiver', subject_id: 7 }),
        ]);
      }),
    );
    renderRoutes(routes, '/');
    const section = await screen.findByRole('region', { name: 'Your recent work' });
    expect(await within(section).findByRole('link', { name: 'Caregiver 7' })).toHaveAttribute(
      'href',
      '/caregivers/7',
    );
    expect(within(section).getByText(/Changed a caregiver’s details/)).toBeInTheDocument();
    expect(seen[0]!.get('filter[actor_id]')).toBe('10');
    expect(within(section).getByRole('link', { name: 'All your activity' })).toHaveAttribute(
      'href',
      '/activity-log?actor_id=10',
    );
  });

  it('says what will appear when there is no work yet, and offers a retry on failure', async () => {
    server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin('administrator'))));
    const first = renderRoutes(routes, '/');
    expect(
      await screen.findByText(/Patients and caregivers you add, change or open/),
    ).toBeInTheDocument();
    first.unmount();

    server.use(http.get(apiUrl('/admin/activity-log'), () => fail(503, 'Unavailable')));
    renderRoutes(routes, '/');
    expect(
      await screen.findByText('Could not load your recent work', {}, { timeout: 4000 }),
    ).toBeInTheDocument();
  });
});

describe('recent records', () => {
  it('skips sign-ins and views caused by lists, and shows each record once', () => {
    const recent = recentRecords([
      entry({ action: 'auth.login', subject_type: 'administrator', subject_id: 1 }),
      entry({ action: 'patient.viewed', subject_id: 30, metadata: { via: 'list' } }),
      entry({ action: 'patient.allergy.viewed', subject_type: 'patient_allergy', subject_id: 2 }),
      entry({ action: 'patient.viewed', subject_id: 12 }),
      entry({
        action: 'patient.allergy.added',
        subject_type: 'patient_allergy',
        subject_id: 4,
        metadata: { patient_id: 12 },
      }),
      entry({ action: 'admin.deactivated', subject_type: 'administrator', subject_id: 3 }),
      entry({
        action: 'leave.recorded',
        subject_type: 'leave_request',
        subject_id: 5,
        metadata: { caregiver_id: 7 },
      }),
    ]);
    expect(recent.map(({ record, entry: { action } }) => [record.label, action])).toEqual([
      ['Patient 12', 'patient.viewed'],
      ['Caregiver 7', 'leave.recorded'],
    ]);
  });
});
