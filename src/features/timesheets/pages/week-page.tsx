import { useMutation } from '@tanstack/react-query';
import { addDays, format, parseISO, startOfISOWeek } from 'date-fns';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import {
  Button,
  EmptyState,
  Notice,
  PageHeader,
  Table,
  TBody,
  Td,
  Th,
  THead,
  Tr,
} from '@/design-system';
import { api } from '@/lib/api';
import { formatCalendarRange, formatMinutes, ukToday } from '@/lib/format/dates';
import { ListBody } from '@/lib/list/list-body';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useWeeklyHours } from '../api';
import { TimesheetStatusPill } from '../components/timesheet-status';
import { refusal } from '../refusal';

const toDate = (date: Date) => format(date, 'yyyy-MM-dd');
const mondayOf = (date: string, offsetDays = 0) =>
  toDate(addDays(startOfISOWeek(parseISO(date)), offsetDays));

function weekFrom(value: string | null): string {
  const valid = value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
  // Timesheets are checked once a week has ended, so the page opens on last week.
  return valid ? mondayOf(value) : mondayOf(ukToday(), -7);
}

function save(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Revoked on a later tick: some browsers read the URL after click() returns.
  setTimeout(() => URL.revokeObjectURL(url));
}

function Export({ week, approved, total }: { week: string; approved: number; total: number }) {
  const download = useMutation({
    mutationFn: () => api.download(`/admin/weekly-hours/${week}/export`),
    onSuccess: (file) => save(file, `medbridge-hours-${week}.csv`),
  });
  const left = total - approved;
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="secondary"
        disabled={approved === 0}
        pending={download.isPending}
        onClick={() => download.mutate()}
      >
        <Download aria-hidden />
        Download for payroll
      </Button>
      <p className="text-sm text-ink-muted">
        {approved === 0
          ? 'Available once at least one timesheet for this week is approved.'
          : left === 0
            ? 'Every timesheet for this week is approved and will be in the file.'
            : `The file has approved timesheets only. ${left} ${left === 1 ? 'caregiver' : 'caregivers'} will be left out.`}
      </p>
      {download.isError ? (
        <Notice tone="critical" role="alert" title="The file was not downloaded">
          {refusal(download.error)}
        </Notice>
      ) : null}
    </div>
  );
}

/** A week's hours for every caregiver: the weekly report and the way into each timesheet. */
export function WeekPage() {
  useDocumentTitle('Timesheets');
  const [params, setParams] = useSearchParams();
  const monday = weekFrom(params.get('week'));
  const query = useWeeklyHours(monday);
  const report = query.data;
  const go = (week: string) => setParams({ week }, { replace: true });

  return (
    <>
      <PageHeader
        title="Timesheets"
        description="Hours each caregiver worked, Monday to Sunday. A week can be reviewed and approved once it has ended."
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          className="px-2"
          aria-label="Previous week"
          onClick={() => go(mondayOf(monday, -7))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="px-2"
          aria-label="Next week"
          onClick={() => go(mondayOf(monday, 7))}
        >
          <ChevronRight aria-hidden />
        </Button>
        <Button variant="secondary" size="sm" onClick={() => go(mondayOf(ukToday()))}>
          This week
        </Button>
        <p className="tabular text-sm font-semibold text-ink" aria-live="polite">
          {formatCalendarRange(monday, toDate(addDays(parseISO(monday), 6)))}
        </p>
      </div>

      {report && report.totals.caregiver_count > 0 ? (
        <div className="flex flex-wrap items-start justify-between gap-4">
          <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
            <div>
              <dt className="text-ink-muted">Hours recorded</dt>
              <dd className="tabular text-lg font-semibold text-ink">
                {formatMinutes(report.totals.recorded_minutes)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Hours approved</dt>
              <dd className="tabular text-lg font-semibold text-ink">
                {formatMinutes(report.totals.approved_minutes)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Timesheets approved</dt>
              <dd className="tabular text-lg font-semibold text-ink">
                {report.totals.approved_count} of {report.totals.caregiver_count}
              </dd>
            </div>
          </dl>
          <Export
            key={monday}
            week={monday}
            approved={report.totals.approved_count}
            total={report.totals.caregiver_count}
          />
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-surface border border-line bg-surface">
        <Table caption="Timesheets">
          <THead>
            <tr>
              <Th>Caregiver</Th>
              <Th>Status</Th>
              <Th>Worked</Th>
              <Th className="hidden md:table-cell">Scheduled</Th>
              <Th className="hidden lg:table-cell">Visits worked</Th>
              <Th>Visits to check</Th>
            </tr>
          </THead>
          <TBody>
            <ListBody
              columns={6}
              isPending={query.isPending}
              error={query.isError ? query.error : null}
              onRetry={() => void query.refetch()}
              rows={report?.caregivers}
              empty={
                <EmptyState title="No visits in this week">
                  A caregiver’s timesheet appears here once they have a visit scheduled in the week.
                </EmptyState>
              }
              renderRow={(row) => (
                <Tr key={row.caregiver.id}>
                  <Td>
                    <Link
                      to={`/timesheets/${row.caregiver.id}/${monday}`}
                      className="font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      {row.caregiver.name}
                    </Link>
                  </Td>
                  <Td>
                    <TimesheetStatusPill status={row.status} />
                  </Td>
                  <Td className="tabular whitespace-nowrap">{formatMinutes(row.worked_minutes)}</Td>
                  <Td className="tabular hidden whitespace-nowrap md:table-cell">
                    {formatMinutes(row.scheduled_minutes)}
                  </Td>
                  <Td className="tabular hidden lg:table-cell">
                    {row.visits_worked} of {row.visit_count}
                  </Td>
                  <Td className="tabular">
                    {row.flagged_count > 0 ? (
                      row.flagged_count
                    ) : (
                      <span className="text-ink-muted">None</span>
                    )}
                  </Td>
                </Tr>
              )}
            />
          </TBody>
        </Table>
      </div>
    </>
  );
}
