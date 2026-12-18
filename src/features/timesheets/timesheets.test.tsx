import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/router';
import { apiUrl, fail, ok } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import type { TimesheetDetail, TimesheetSummary, TimesheetVisit, WeeklyHours } from './types';

const week = '2026-12-07';
const summary: TimesheetSummary = {
  caregiver: { id: 7, name: 'Sam Carter' },
  week_starts_on: week,
  week_ends_on: '2026-12-13',
  status: 'open',
  reviewed_at: null,
  approved_at: null,
  visit_count: 3,
  visits_worked: 2,
  flagged_count: 1,
  scheduled_minutes: 180,
  worked_minutes: 125,
};
const visit = (overrides: Partial<TimesheetVisit> = {}): TimesheetVisit => ({
  shift_id: 31,
  attendance_record_id: 91,
  patient: { id: 12, full_legal_name: 'Mary Jones', preferred_name: null },
  scheduled_starts_at: '2026-12-08T09:00:00Z',
  scheduled_ends_at: '2026-12-08T10:00:00Z',
  clocked_in_at: '2026-12-08T09:02:41Z',
  clocked_out_at: null,
  scheduled_minutes: 60,
  worked_minutes: 0,
  cover_reason: null,
  flags: ['missing_clock_out'],
  ...overrides,
});
const detail = (overrides: Partial<TimesheetDetail> = {}): TimesheetDetail => ({
  ...summary,
  visits: [visit()],
  reopenings: [],
  ...overrides,
});
const report = (approved: number): WeeklyHours => ({
  week_starts_on: week,
  week_ends_on: '2026-12-13',
  totals: {
    caregiver_count: 2,
    approved_count: approved,
    recorded_minutes: 250,
    approved_minutes: 125,
  },
  caregivers: [summary, { ...summary, caregiver: { id: 8, name: 'Jo Price' }, status: 'approved' }],
});

const path = `/admin/caregivers/7/timesheets/${week}`;
const serve = (timesheet: TimesheetDetail) =>
  server.use(http.get(apiUrl(path), () => ok(timesheet)));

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
afterEach(() => vi.restoreAllMocks());

describe('week of timesheets', () => {
  it('shows totals and links each caregiver to their timesheet', async () => {
    server.use(http.get(apiUrl(`/admin/weekly-hours/${week}`), () => ok(report(1))));
    // Any date in the week resolves to its Monday.
    renderRoutes(routes, '/timesheets?week=2026-12-10');
    expect(await screen.findByRole('link', { name: 'Sam Carter' })).toHaveAttribute(
      'href',
      `/timesheets/7/${week}`,
    );
    expect(screen.getByText('4 h 10 min')).toBeInTheDocument();
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    expect(screen.getByText(/1 caregiver will be left out/)).toBeInTheDocument();
  });

  it('does not offer the payroll file until a timesheet is approved', async () => {
    server.use(http.get(apiUrl(`/admin/weekly-hours/${week}`), () => ok(report(0))));
    renderRoutes(routes, `/timesheets?week=${week}`);
    expect(await screen.findByRole('button', { name: 'Download for payroll' })).toBeDisabled();
  });

  it('downloads the CSV under a name with the week in it', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      if (this.download) saved.push(this.download);
    });
    server.use(
      http.get(apiUrl(`/admin/weekly-hours/${week}`), () => ok(report(1))),
      http.get(
        apiUrl(`/admin/weekly-hours/${week}/export`),
        () =>
          new HttpResponse('Caregiver ID,Caregiver\n', { headers: { 'Content-Type': 'text/csv' } }),
      ),
    );
    renderRoutes(routes, `/timesheets?week=${week}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Download for payroll' }));
    await waitFor(() => expect(saved).toEqual([`medbridge-hours-${week}.csv`]));
  });

  it('shows the API’s reason when the download is refused, and saves nothing', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click');
    server.use(
      http.get(apiUrl(`/admin/weekly-hours/${week}`), () => ok(report(1))),
      http.get(apiUrl(`/admin/weekly-hours/${week}/export`), () =>
        fail(422, 'Invalid', { week: ['No timesheet is approved for this week.'] }),
      ),
    );
    renderRoutes(routes, `/timesheets?week=${week}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Download for payroll' }));
    expect(await screen.findByText('No timesheet is approved for this week.')).toBeInTheDocument();
    expect(click).not.toHaveBeenCalled();
  });
});

describe('one timesheet', () => {
  it('corrects a missing clock-out, keeping the recorded start to the second', async () => {
    let sent: unknown;
    serve(detail());
    server.use(
      http.post(apiUrl('/admin/attendance-records/91/adjustments'), async ({ request }) => {
        sent = await request.json();
        return ok({}, 'Created', { status: 201 });
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, `/timesheets/7/${week}`);
    expect(await screen.findByText('Did not clock out')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Correct hours: Mary Jones/ }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByLabelText(/^Ended/)).toHaveValue('');
    await user.type(dialog.getByLabelText(/^Ended/), '2026-12-08T10:05');
    await user.type(dialog.getByLabelText(/^Reason/), 'Phone battery died');
    await user.click(dialog.getByRole('button', { name: 'Save correction' }));
    await waitFor(() =>
      expect(sent).toEqual({
        clocked_in_at: '2026-12-08T09:02:41Z',
        clocked_out_at: '2026-12-08T10:05:00.000Z',
        reason: 'Phone battery died',
      }),
    );
  });

  it('sends nothing without a reason', async () => {
    let called = false;
    serve(detail({ visits: [visit({ clocked_out_at: '2026-12-08T10:00:00Z', flags: [] })] }));
    server.use(
      http.post(apiUrl('/admin/attendance-records/91/adjustments'), () => {
        called = true;
        return ok({});
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, `/timesheets/7/${week}`);
    await user.click(await screen.findByRole('button', { name: /^Correct hours/ }));
    await user.click(await screen.findByRole('button', { name: 'Save correction' }));
    expect(screen.getByText('Enter a reason. It is kept with the hours.')).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('enters hours for a visit with no clock-in against the shift and caregiver', async () => {
    let sent: unknown;
    serve(
      detail({
        visits: [
          visit({ attendance_record_id: null, clocked_in_at: null, flags: ['no_clock_in'] }),
        ],
      }),
    );
    server.use(
      http.post(apiUrl('/admin/shifts/31/attendance'), async ({ request }) => {
        sent = await request.json();
        return ok({}, 'Created', { status: 201 });
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, `/timesheets/7/${week}`);
    await user.click(await screen.findByRole('button', { name: /^Enter hours: Mary Jones/ }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByLabelText(/^Started/), '2026-12-08T09:00');
    await user.type(dialog.getByLabelText(/^Ended/), '2026-12-08T10:00');
    await user.type(dialog.getByLabelText(/^Reason/), 'Confirmed by phone');
    await user.click(dialog.getByRole('button', { name: 'Enter hours' }));
    await waitFor(() =>
      expect(sent).toEqual({
        caregiver_id: 7,
        clocked_in_at: '2026-12-08T09:00:00.000Z',
        clocked_out_at: '2026-12-08T10:00:00.000Z',
        reason: 'Confirmed by phone',
      }),
    );
  });

  it('shows the API’s reason when a week is not ready for review', async () => {
    serve(detail());
    server.use(
      http.post(apiUrl(`${path}/review`), () =>
        fail(422, 'Invalid', {
          timesheet: ['A visit is missing a clock-out. Enter the time first.'],
        }),
      ),
    );
    renderRoutes(routes, `/timesheets/7/${week}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Mark as reviewed' }));
    expect(
      await screen.findByText('A visit is missing a clock-out. Enter the time first.'),
    ).toBeInTheDocument();
  });

  it('approves only after confirmation', async () => {
    let calls = 0;
    serve(detail({ status: 'reviewed' }));
    server.use(
      http.post(apiUrl(`${path}/approval`), () => {
        calls += 1;
        return ok(detail({ status: 'approved' }));
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, `/timesheets/7/${week}`);
    await user.click(await screen.findByRole('button', { name: 'Approve timesheet' }));
    expect(calls).toBe(0);
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Approve timesheet' }),
    );
    expect(await screen.findByText('These hours are approved and locked.')).toBeInTheDocument();
    expect(calls).toBe(1);
    expect(screen.queryByRole('button', { name: /^Correct hours/ })).not.toBeInTheDocument();
  });

  it('warns before approving a week with a visit nobody clocked in to', async () => {
    serve(
      detail({
        status: 'reviewed',
        visits: [
          visit({ attendance_record_id: null, clocked_in_at: null, flags: ['no_clock_in'] }),
        ],
      }),
    );
    renderRoutes(routes, `/timesheets/7/${week}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Approve timesheet' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('1 visit has no hours recorded')).toBeInTheDocument();
  });

  it('needs a reason to reopen', async () => {
    let sent: unknown;
    serve(detail({ status: 'approved' }));
    server.use(
      http.post(apiUrl(`${path}/reopening`), async ({ request }) => {
        sent = await request.json();
        return ok(detail());
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, `/timesheets/7/${week}`);
    await user.click(await screen.findByRole('button', { name: 'Reopen timesheet' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Reopen timesheet' }));
    expect(dialog.getByText('Enter a reason. It is kept with the timesheet.')).toBeInTheDocument();
    expect(sent).toBeUndefined();
    await user.type(dialog.getByRole('textbox'), 'Wrong end time on Tuesday');
    await user.click(dialog.getByRole('button', { name: 'Reopen timesheet' }));
    await waitFor(() => expect(sent).toEqual({ reason: 'Wrong end time on Tuesday' }));
  });
});
