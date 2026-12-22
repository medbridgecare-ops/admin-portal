import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { apiUrl, fail, ok } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';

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

describe('needs your attention', () => {
  it('lists cover, leave, care reports, then each week of timesheets, linking to where the work is done', async () => {
    server.use(
      http.get(apiUrl('/admin/needs-attention'), () =>
        ok({
          leave_requests: { pending: 1 },
          visits: { needs_cover: 3, next_starts_at: '2026-12-18T08:30:00Z' },
          care_reports: { awaiting_review: 2 },
          timesheets: {
            awaiting_review: 4,
            awaiting_approval: 1,
            weeks: [{ week_starts_on: '2026-12-07', awaiting_review: 4, awaiting_approval: 1 }],
          },
        }),
      ),
    );
    renderRoutes(routes, '/');
    const section = await screen.findByRole('region', { name: 'Needs your attention' });
    const links = await within(section).findAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['3 visits need cover', '/schedule?view=needs-cover'],
      ['1 leave request is waiting for a decision', '/leave?status=pending'],
      ['2 care reports are waiting for review', '/care-reports?status=submitted'],
      ['Timesheets for 7 – 13 Dec 2026', '/timesheets?week=2026-12-07'],
    ]);
    expect(within(section).getByText('4 to review, 1 to approve')).toBeInTheDocument();
  });

  it('says so when nothing is waiting', async () => {
    renderRoutes(routes, '/');
    expect(await screen.findByText(/No visits need cover, and no leave/)).toBeInTheDocument();
  });

  it('offers a retry when the counts cannot be loaded, rather than saying all is clear', async () => {
    server.use(http.get(apiUrl('/admin/needs-attention'), () => fail(403, 'Forbidden')));
    renderRoutes(routes, '/');
    expect(
      await screen.findByText('Could not check what needs your attention'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/No visits need cover/)).not.toBeInTheDocument();
  });
});
