import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import {
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Field,
  Notice,
  PageHeader,
  Skeleton,
  StatusPill,
  statusIcons,
  Textarea,
  toast,
} from '@/design-system';
import { describeError, isApiError } from '@/lib/api';
import {
  formatCalendarDate,
  formatCalendarRange,
  formatDateTime,
  formatMinutes,
  formatTime,
  ukDateOf,
} from '@/lib/format/dates';
import { isId } from '@/lib/list/use-list-params';
import { BackLink, RecordSection } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useChangeTimesheet, useTimesheet, type StateChange } from '../api';
import { TimeDialog } from '../components/time-dialog';
import { TimesheetStatusPill } from '../components/timesheet-status';
import { refusal } from '../refusal';
import type { TimesheetDetail, TimesheetVisit, VisitFlag } from '../types';

const FLAGS: Record<VisitFlag, string> = {
  added_as_cover: 'Added as cover after the visit started',
  no_clock_in: 'Did not clock in',
  missing_clock_out: 'Did not clock out',
  entered_by_hand: 'Hours entered by an administrator',
  clocked_in_early: 'Clocked in early',
  clocked_in_late: 'Clocked in late',
  clocked_out_early: 'Clocked out early',
  clocked_out_late: 'Clocked out late',
};

/** Flags that leave the hours unknown, as opposed to merely unexpected. */
const MISSING: VisitFlag[] = ['no_clock_in', 'missing_clock_out'];

function VisitRow({
  visit,
  onEdit,
}: {
  visit: TimesheetVisit;
  /** Absent when the hours are locked or the visit has not finished. */
  onEdit?: () => void;
}) {
  const date = formatCalendarDate(ukDateOf(visit.scheduled_starts_at));
  const action = visit.attendance_record_id === null ? 'Enter hours' : 'Correct hours';
  return (
    <li className="grid gap-x-6 gap-y-3 py-4 text-sm first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_9rem_9rem_8.5rem]">
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <div>
          <h3 className="font-semibold text-ink [overflow-wrap:anywhere]">
            {visit.patient.full_legal_name}
          </h3>
          <p className="tabular text-ink-muted">{date}</p>
        </div>
        {visit.flags.map((flag) => (
          <StatusPill
            key={flag}
            tone={MISSING.includes(flag) ? 'critical' : 'caution'}
            icon={statusIcons.pending}
          >
            {FLAGS[flag]}
          </StatusPill>
        ))}
        {visit.cover_reason ? (
          <p className="text-ink-muted [overflow-wrap:anywhere]">{visit.cover_reason}</p>
        ) : null}
      </div>
      <dl>
        <dt className="text-ink-muted">Scheduled</dt>
        <dd className="tabular">
          {formatTime(visit.scheduled_starts_at)} to {formatTime(visit.scheduled_ends_at)}
          <span className="block text-ink-muted">{formatMinutes(visit.scheduled_minutes)}</span>
        </dd>
      </dl>
      <dl>
        <dt className="text-ink-muted">Worked</dt>
        <dd className="tabular">
          {visit.clocked_in_at ? (
            <>
              {formatTime(visit.clocked_in_at)} to{' '}
              {visit.clocked_out_at ? formatTime(visit.clocked_out_at) : 'no end time'}
              {visit.clocked_out_at ? (
                <span className="block font-semibold">{formatMinutes(visit.worked_minutes)}</span>
              ) : null}
            </>
          ) : (
            <span className="text-ink-muted">No times</span>
          )}
        </dd>
      </dl>
      <div className="md:justify-self-end">
        {onEdit ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={onEdit}
            aria-label={`${action}: ${visit.patient.full_legal_name}, ${date}`}
          >
            {action}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

const COPY = {
  review: { button: 'Mark as reviewed', done: 'Timesheet marked as reviewed' },
  approval: { button: 'Approve timesheet', done: 'Timesheet approved' },
  reopening: { button: 'Reopen timesheet', done: 'Timesheet reopened' },
} as const;

const NEXT = { open: 'review', reviewed: 'approval', approved: 'reopening' } as const;

function StateActions({ timesheet, week }: { timesheet: TimesheetDetail; week: string }) {
  const change = useChangeTimesheet(timesheet.caregiver.id, week);
  const [dialog, setDialog] = useState<'approval' | 'reopening' | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const action = NEXT[timesheet.status];
  // The API approves a week with these in it, and they count as no time at all.
  const unclocked = timesheet.visits.filter((visit) => visit.flags.includes('no_clock_in')).length;

  const run = (input: StateChange) => {
    setError(null);
    change.mutate(input, {
      onSuccess: () => {
        setDialog(null);
        setReason('');
        toast.success(COPY[input.action].done);
      },
      onError: (failure) => {
        if (input.action !== 'reopening') setDialog(null);
        setError(refusal(failure));
      },
    });
  };

  const reopen = (event: FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) return setError('Enter a reason. It is kept with the timesheet.');
    run({ action: 'reopening', reason: reason.trim() });
  };

  return (
    <div className="flex flex-col items-start gap-3">
      {error && dialog !== 'reopening' ? (
        <Notice tone="critical" role="alert" title="The timesheet was not changed">
          {error}
        </Notice>
      ) : null}
      <Button
        variant={action === 'reopening' ? 'secondary' : 'primary'}
        pending={change.isPending && dialog === null}
        onClick={() => {
          setError(null);
          if (action === 'review') run({ action });
          else setDialog(action);
        }}
      >
        {COPY[action].button}
      </Button>
      <ConfirmDialog
        open={dialog === 'approval'}
        onOpenChange={(next) => !next && setDialog(null)}
        title="Approve timesheet"
        confirmLabel="Approve timesheet"
        pending={change.isPending}
        onConfirm={() => run({ action: 'approval' })}
      >
        <p>
          This approves{' '}
          <strong className="tabular">{formatMinutes(timesheet.worked_minutes)}</strong> for{' '}
          {timesheet.caregiver.name}, and includes them in the payroll file for this week.
        </p>
        {unclocked > 0 ? (
          <Notice
            tone="caution"
            title={
              unclocked === 1
                ? '1 visit has no hours recorded'
                : `${unclocked} visits have no hours recorded`
            }
          >
            {timesheet.caregiver.name} did not clock in. If{' '}
            {unclocked === 1 ? 'this visit was' : 'these visits were'} made, enter the hours before
            you approve, or they will not be paid.
          </Notice>
        ) : null}
        <p>The hours are locked. To change them later, the timesheet has to be reopened.</p>
      </ConfirmDialog>
      <Dialog
        open={dialog === 'reopening'}
        onOpenChange={(next) => !next && !change.isPending && setDialog(null)}
        title="Reopen timesheet"
        description="The hours can be changed again, and the timesheet will need to be reviewed and approved again. It is left out of the payroll file until then."
        footer={
          <>
            <Button variant="secondary" disabled={change.isPending} onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button type="submit" form="reopen-timesheet" pending={change.isPending}>
              Reopen timesheet
            </Button>
          </>
        }
      >
        <form id="reopen-timesheet" noValidate onSubmit={reopen}>
          <Field label="Reason" required error={error ?? undefined}>
            <Textarea
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
        </form>
      </Dialog>
    </div>
  );
}

function Missing() {
  return (
    <>
      <BackLink to="/timesheets">Timesheets</BackLink>
      <Notice tone="critical" title="There is no timesheet at this address" />
    </>
  );
}

function Loaded({ caregiverId, week }: { caregiverId: number; week: string }) {
  const query = useTimesheet(caregiverId, week);
  const [editing, setEditing] = useState<TimesheetVisit | null>(null);
  const back = <BackLink to={`/timesheets?week=${week}`}>Timesheets</BackLink>;

  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (query.isError) {
    if (isApiError(query.error) && query.error.status === 404) return <Missing />;
    return (
      <>
        {back}
        <Notice
          tone="critical"
          role="alert"
          title="Could not load this timesheet"
          action={
            <Button variant="secondary" onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        >
          {describeError(query.error)}
        </Notice>
      </>
    );
  }

  const timesheet = query.data;
  const locked = timesheet.status === 'approved';
  return (
    <>
      {back}
      <PageHeader
        title={timesheet.caregiver.name}
        description={`Timesheet for ${formatCalendarRange(timesheet.week_starts_on, timesheet.week_ends_on)}. Patients shown here are recorded as viewed in the activity log.`}
      />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <TimesheetStatusPill status={timesheet.status} />
        <p>
          <span className="tabular font-semibold">{formatMinutes(timesheet.worked_minutes)}</span>{' '}
          worked of{' '}
          <span className="tabular font-semibold">
            {formatMinutes(timesheet.scheduled_minutes)}
          </span>{' '}
          scheduled
        </p>
        <Link
          to={`/caregivers/${caregiverId}`}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Caregiver record
        </Link>
      </div>

      <RecordSection
        id="visits"
        title="Visits"
        description={locked ? 'These hours are approved and locked.' : undefined}
      >
        {timesheet.visits.length === 0 ? (
          <EmptyState title="No visits in this week">
            There is nothing to review for {timesheet.caregiver.name}.
          </EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {timesheet.visits.map((visit) => (
              <VisitRow
                key={visit.shift_id}
                visit={visit}
                onEdit={
                  !locked && new Date(visit.scheduled_ends_at) <= new Date()
                    ? () => setEditing(visit)
                    : undefined
                }
              />
            ))}
          </ul>
        )}
      </RecordSection>

      {timesheet.visits.length > 0 ? <StateActions timesheet={timesheet} week={week} /> : null}

      {timesheet.reopenings.length > 0 ? (
        <RecordSection id="reopenings" title="Times this timesheet was reopened">
          <ul className="flex flex-col divide-y divide-line">
            {timesheet.reopenings.map((reopening, index) => (
              <li key={index} className="py-3 text-sm first:pt-0 last:pb-0">
                <p className="[overflow-wrap:anywhere]">{reopening.reason}</p>
                <p className="text-ink-muted">
                  {reopening.reopened_by.name}, {formatDateTime(reopening.created_at)}
                </p>
              </li>
            ))}
          </ul>
        </RecordSection>
      ) : null}

      {editing ? (
        <TimeDialog
          timesheet={timesheet}
          week={week}
          visit={editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

/** One caregiver's week: recorded against scheduled time, corrections, review and approval. */
export function TimesheetPage() {
  const { caregiverId = '', week = '' } = useParams();
  useDocumentTitle('Timesheet');
  if (!isId(caregiverId) || !/^\d{4}-\d{2}-\d{2}$/.test(week)) return <Missing />;
  return <Loaded caregiverId={Number(caregiverId)} week={week} />;
}
