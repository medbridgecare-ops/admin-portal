import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { apiUrl, fail, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import type { Leave, LeaveDetail } from './types';

const request: Leave = {
  id: 4,
  caregiver: { id: 7, name: 'Sam Carter' },
  starts_on: '2026-12-22',
  ends_on: '2026-12-26',
  reason: 'Family wedding',
  status: 'pending',
  requested_by_caregiver: true,
  decline_reason: null,
  decided_at: null,
  created_at: '2026-12-15T10:00:00Z',
};
const detail = (overrides: Partial<LeaveDetail> = {}): LeaveDetail => ({
  ...request,
  affected_visits: [],
  ...overrides,
});

let reads = 0;
const serve = (leave: LeaveDetail) =>
  server.use(
    http.get(apiUrl('/admin/leave-requests/4'), () => {
      reads += 1;
      return ok(leave);
    }),
  );

beforeEach(() => {
  reads = 0;
  server.use(
    http.get(apiUrl('/admin/auth/me'), () =>
      ok({
        id: 1,
        user_id: 10,
        name: 'Ada Lovelace',
        email: 'ada@example.test',
        role: 'administrator',
        status: 'active',
        two_factor_enabled: true,
        created_at: '2026-12-01T09:00:00Z',
      }),
    ),
  );
});

describe('leave requests', () => {
  it('links requests from the list, and not leave an administrator recorded', async () => {
    server.use(
      http.get(apiUrl('/admin/leave-requests'), () =>
        okPage([request, { ...request, id: 5, status: 'approved', requested_by_caregiver: false }]),
      ),
    );
    renderRoutes(routes, '/leave');
    expect(await screen.findByRole('link', { name: 'Review request' })).toHaveAttribute(
      'href',
      '/leave/4',
    );
    expect(screen.queryByRole('link', { name: 'View request' })).not.toBeInTheDocument();
  });

  it('will not offer approval while visits are booked on the days', async () => {
    serve(
      detail({
        affected_visits: [
          {
            id: 9,
            starts_at: '2026-12-23T09:00:00Z',
            ends_at: '2026-12-23T10:00:00Z',
            patient: { id: 12, full_legal_name: 'Mary Jones', preferred_name: null },
          },
        ],
      }),
    );
    renderRoutes(routes, '/leave/4');
    expect(await screen.findByText('Mary Jones')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open in schedule' })).toHaveAttribute(
      'href',
      '/schedule?week=2026-12-23&caregiver=7',
    );
    expect(screen.getByRole('button', { name: 'Approve leave' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Decline leave' })).toBeEnabled();
  });

  it('approves after confirmation, without reading the request (and its patients) again', async () => {
    serve(detail());
    server.use(
      http.post(apiUrl('/admin/leave-requests/4/approval'), () =>
        ok({ ...request, status: 'approved', decided_at: '2026-12-17T10:00:00Z' }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/leave/4');
    await user.click(await screen.findByRole('button', { name: 'Approve leave' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Approve leave' }),
    );
    expect(await screen.findByText('Approved')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Decline leave' })).not.toBeInTheDocument();
    expect(reads).toBe(1);
  });

  it('shows clashes the API finds at the moment of approval', async () => {
    serve(detail());
    server.use(
      http.post(apiUrl('/admin/leave-requests/4/approval'), () =>
        fail(422, 'Invalid', { conflicts: ['Sam Carter has a visit on 24 Dec at 09:00.'] }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/leave/4');
    await user.click(await screen.findByRole('button', { name: 'Approve leave' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Approve leave' }),
    );
    expect(
      await screen.findByText('Sam Carter has a visit on 24 Dec at 09:00.'),
    ).toBeInTheDocument();
  });

  it('needs a reason to decline, and sends it', async () => {
    let sent: unknown;
    serve(detail());
    server.use(
      http.post(apiUrl('/admin/leave-requests/4/decline'), async ({ request: req }) => {
        sent = await req.json();
        return ok({ ...request, status: 'declined', decline_reason: 'No cover available' });
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/leave/4');
    await user.click(await screen.findByRole('button', { name: 'Decline leave' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Decline leave' }));
    expect(
      within(dialog).getByText('Enter a reason. The caregiver will see it.'),
    ).toBeInTheDocument();
    expect(sent).toBeUndefined();
    await user.type(within(dialog).getByRole('textbox'), '  No cover available ');
    await user.click(within(dialog).getByRole('button', { name: 'Decline leave' }));
    expect(await screen.findByText('No cover available')).toBeInTheDocument();
    expect(sent).toEqual({ reason: 'No cover available' });
  });
});
