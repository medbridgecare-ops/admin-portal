import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { apiUrl, fail, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import type { CareReport, CareReportWithVersions } from './types';

const report: CareReport = {
  id: 5,
  status: 'submitted',
  latest_version: 2,
  caregiver: { id: 7, name: 'Sam Carter' },
  shift: {
    id: 81,
    starts_at: '2026-12-18T09:00:00Z',
    ends_at: '2026-12-18T10:00:00Z',
    patient: { id: 3, full_legal_name: 'Margaret Okafor', preferred_name: null },
  },
  created_at: '2026-12-18T10:30:00Z',
  updated_at: '2026-12-19T11:00:00Z',
};

const detail = (overrides: Partial<CareReportWithVersions> = {}): CareReportWithVersions => ({
  ...report,
  versions: [
    {
      version: 1,
      activities: 'Helped with lunch.',
      observations: null,
      comments: null,
      submitted_at: '2026-12-18T10:30:00Z',
      decision: 'returned',
      decision_comment: 'Add how she ate.',
      decided_at: '2026-12-18T15:00:00Z',
    },
    {
      version: 2,
      activities: 'Helped with lunch. She ate half.',
      observations: 'Seemed tired.',
      comments: null,
      submitted_at: '2026-12-19T11:00:00Z',
      decision: null,
      decision_comment: null,
      decided_at: null,
    },
  ],
  ...overrides,
});

let reads = 0;
const serve = (value: CareReportWithVersions) =>
  server.use(
    http.get(apiUrl('/admin/care-reports/5'), () => {
      reads += 1;
      return ok(value);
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

describe('care report list', () => {
  it('shows each report with its status in words, linked to the report', async () => {
    server.use(http.get(apiUrl('/admin/care-reports'), () => okPage([report])));
    renderRoutes(routes, '/care-reports');
    expect(await screen.findByRole('link', { name: 'Margaret Okafor' })).toHaveAttribute(
      'href',
      '/care-reports/5',
    );
    expect(within(screen.getByRole('table')).getByText('Waiting for review')).toBeInTheDocument();
  });

  it('sends the status filter from the address to the API', async () => {
    let query: URLSearchParams | undefined;
    server.use(
      http.get(apiUrl('/admin/care-reports'), ({ request }) => {
        query = new URL(request.url).searchParams;
        return okPage([report]);
      }),
    );
    renderRoutes(routes, '/care-reports?status=submitted');
    await screen.findByRole('link', { name: 'Margaret Okafor' });
    expect(query?.get('filter[status]')).toBe('submitted');
  });

  it('asks once only: a failed read is not retried, because each read logs patient views', async () => {
    let calls = 0;
    server.use(
      http.get(apiUrl('/admin/care-reports'), () => {
        calls += 1;
        return fail(500, 'Server error');
      }),
    );
    renderRoutes(routes, '/care-reports');
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(calls).toBe(1);
  });
});

describe('care report', () => {
  it('shows the latest version, with earlier versions and their comments kept', async () => {
    serve(detail());
    renderRoutes(routes, '/care-reports/5');
    expect(await screen.findByText('Helped with lunch. She ate half.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Version 2' })).toBeInTheDocument();
    expect(screen.getByText(/Version 1, submitted/)).toBeInTheDocument();
    expect(screen.getByText('Add how she ate.')).toBeInTheDocument();
  });

  it('approves after a warning that it is final, without reading the report again', async () => {
    serve(detail());
    server.use(
      http.post(apiUrl('/admin/care-reports/5/approval'), () => ok(detail({ status: 'approved' }))),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/care-reports/5');
    await user.click(await screen.findByRole('button', { name: 'Approve report' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/is final/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Approve report' }));
    expect(
      await screen.findByText('This report is final and cannot be changed.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve report' })).not.toBeInTheDocument();
    expect(reads).toBe(1);
  });

  it('needs a comment to return a report, and sends it', async () => {
    let sent: unknown;
    serve(detail());
    server.use(
      http.post(apiUrl('/admin/care-reports/5/return'), async ({ request }) => {
        sent = await request.json();
        return ok(detail({ status: 'returned' }));
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/care-reports/5');
    await user.click(await screen.findByRole('button', { name: 'Return with a comment' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Return report' }));
    expect(
      await within(dialog).findByText('Say what the caregiver should change.'),
    ).toBeInTheDocument();
    expect(sent).toBeUndefined();
    await user.type(within(dialog).getByLabelText(/Comment/), 'Say what she drank.');
    await user.click(within(dialog).getByRole('button', { name: 'Return report' }));
    expect(await screen.findByText('Waiting for the caregiver')).toBeInTheDocument();
    expect(sent).toEqual({ comment: 'Say what she drank.' });
  });

  it('offers no decision on a report that is not waiting for review', async () => {
    serve(detail({ status: 'approved' }));
    renderRoutes(routes, '/care-reports/5');
    await screen.findByRole('heading', { name: 'Version 2' });
    expect(screen.queryByRole('button', { name: 'Approve report' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Return with a comment' })).not.toBeInTheDocument();
  });

  it('explains a report that does not exist, or was never submitted', async () => {
    server.use(http.get(apiUrl('/admin/care-reports/5'), () => fail(404, 'Not found')));
    renderRoutes(routes, '/care-reports/5');
    expect(await screen.findByText('There is no care report at this address')).toBeInTheDocument();
  });

  it('shows the API’s refusal when the report was already decided elsewhere', async () => {
    serve(detail());
    server.use(
      http.post(apiUrl('/admin/care-reports/5/approval'), () =>
        fail(422, 'Invalid', { status: ['Only a submitted report can be approved.'] }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/care-reports/5');
    await user.click(await screen.findByRole('button', { name: 'Approve report' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Approve report' }),
    );
    expect(await screen.findByText('Only a submitted report can be approved.')).toBeInTheDocument();
  });
});
