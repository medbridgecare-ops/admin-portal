import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { apiUrl, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import type { Delivery } from './api';

const delivery = (overrides: Partial<Delivery> = {}): Delivery => ({
  id: 1,
  notification_id: '6f0e4a9e-0000-4000-8000-000000000001',
  title: 'Leave approved',
  recipient: { id: 20, name: 'Sam Carter' },
  channel: 'push',
  status: 'delivered',
  attempts: 1,
  failure_reason: null,
  queued_at: '2026-12-19T10:00:00Z',
  sent_at: '2026-12-19T10:00:05Z',
  delivered_at: '2026-12-19T10:05:00Z',
  failed_at: null,
  ...overrides,
});

beforeEach(() => {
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

describe('notification delivery', () => {
  it('shows status and channel in words, and explains a failure', async () => {
    server.use(
      http.get(apiUrl('/admin/notification-deliveries'), () =>
        okPage([
          delivery(),
          delivery({
            id: 2,
            channel: 'database',
            status: 'failed',
            failure_reason: 'no_registered_device',
            failed_at: '2026-12-19T10:00:06Z',
            delivered_at: null,
          }),
        ]),
      ),
    );
    renderRoutes(routes, '/notifications');
    const table = within(await screen.findByRole('table'));
    expect(await table.findByText('Delivered')).toBeInTheDocument();
    expect(table.getByText('Failed')).toBeInTheDocument();
    expect(screen.getByText(/No phone is signed in to the app/)).toBeInTheDocument();
  });

  it('says plainly when an email has no in-app copy, and shows an unknown failure code as given', async () => {
    server.use(
      http.get(apiUrl('/admin/notification-deliveries'), () =>
        okPage([
          delivery({
            title: null,
            channel: 'mail',
            status: 'failed',
            failure_reason: 'InvalidApp',
          }),
        ]),
      ),
    );
    renderRoutes(routes, '/notifications');
    expect(await screen.findByText('No in-app copy')).toBeInTheDocument();
    expect(screen.getByText('Reason given: InvalidApp')).toBeInTheDocument();
  });

  it('sends filters to the API, and narrows to one recipient from a row', async () => {
    const queries: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl('/admin/notification-deliveries'), ({ request }) => {
        queries.push(new URL(request.url).searchParams);
        return okPage([delivery()]);
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/notifications?status=failed');
    await screen.findByText('Leave approved');
    expect(queries[0]?.get('filter[status]')).toBe('failed');
    await user.click(
      screen.getByRole('button', { name: 'Show only notifications for Sam Carter' }),
    );
    await screen.findByRole('button', { name: 'Show notifications for every recipient' });
    expect(queries.at(-1)?.get('filter[user_id]')).toBe('20');
  });
});
