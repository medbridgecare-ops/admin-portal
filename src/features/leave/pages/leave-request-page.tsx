import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import {
  Button,
  ConfirmDialog,
  Dialog,
  Field,
  Notice,
  PageHeader,
  Skeleton,
  Textarea,
  toast,
} from '@/design-system';
import { describeError, isApiError } from '@/lib/api';
import { formatDateTime, formatTime, formatCalendarDate, ukDateOf } from '@/lib/format/dates';
import { isId } from '@/lib/list/use-list-params';
import { ConflictNotice, conflictsFrom } from '@/lib/ui/conflicts';
import { BackLink, DetailRow, RecordSection } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useDecideLeave, useLeaveRequest } from '../api';
import { LeaveDates } from '../components/leave-dates';
import { LeaveStatusPill } from '../components/leave-status';
import type { LeaveDetail } from '../types';

function refusal(error: unknown): string {
  if (isApiError(error) && error.kind === 'validation') {
    const messages = Object.values(error.errors ?? {}).flat();
    if (messages.length > 0) return messages.join(' ');
  }
  return describeError(error);
}

function AffectedVisits({ leave }: { leave: LeaveDetail }) {
  return (
    <RecordSection
      id="affected"
      title="Visits on these days"
      description={
        leave.affected_visits.length > 0
          ? 'Give each visit to someone else or cancel it. The request can be approved after that.'
          : undefined
      }
    >
      {leave.affected_visits.length === 0 ? (
        <p className="text-sm text-ink-muted">
          {leave.caregiver.name} has no upcoming visits on these days.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {leave.affected_visits.map((visit) => {
            const date = ukDateOf(visit.starts_at);
            return (
              <li
                key={visit.id}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-sm first:pt-0 last:pb-0"
              >
                <div>
                  <span className="tabular">
                    {formatCalendarDate(date)}, {formatTime(visit.starts_at)} to{' '}
                    {formatTime(visit.ends_at)}
                  </span>
                  <span className="block font-semibold">{visit.patient.full_legal_name}</span>
                </div>
                <Link
                  to={`/schedule?week=${date}&caregiver=${leave.caregiver.id}`}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Open in schedule
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </RecordSection>
  );
}

function Decision({ leave }: { leave: LeaveDetail }) {
  const decide = useDecideLeave(leave.id);
  const [open, setOpen] = useState<'approve' | 'decline' | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<string[]>([]);

  const show = (next: 'approve' | 'decline') => {
    setError(null);
    setConflicts([]);
    setOpen(next);
  };

  const approve = () =>
    decide.mutate(
      { approve: true },
      {
        onSuccess: () => {
          setOpen(null);
          toast.success('Leave approved');
        },
        onError: (failure) => {
          setOpen(null);
          const clashes = conflictsFrom(failure);
          if (clashes.length > 0) setConflicts(clashes);
          else setError(refusal(failure));
        },
      },
    );

  const decline = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!reason.trim()) return setError('Enter a reason. The caregiver will see it.');
    decide.mutate(
      { approve: false, reason: reason.trim() },
      {
        onSuccess: () => {
          setOpen(null);
          toast.success('Leave declined');
        },
        onError: (failure) => setError(refusal(failure)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <ConflictNotice
        title="The leave was not approved, because of these clashes"
        conflicts={conflicts}
      />
      {error && open === null ? (
        <Notice tone="critical" role="alert" title="The leave was not approved">
          {error}
        </Notice>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button disabled={leave.affected_visits.length > 0} onClick={() => show('approve')}>
          Approve leave
        </Button>
        <Button variant="secondary" onClick={() => show('decline')}>
          Decline leave
        </Button>
      </div>
      <ConfirmDialog
        open={open === 'approve'}
        onOpenChange={(next) => !next && setOpen(null)}
        title="Approve leave"
        confirmLabel="Approve leave"
        pending={decide.isPending}
        onConfirm={approve}
      >
        <p>
          {leave.caregiver.name} is notified in the Medbridge app. An approval cannot be undone from
          the portal.
        </p>
      </ConfirmDialog>
      <Dialog
        open={open === 'decline'}
        onOpenChange={(next) => !next && !decide.isPending && setOpen(null)}
        title="Decline leave"
        description={`${leave.caregiver.name} is notified in the Medbridge app and can read your reason there.`}
        footer={
          <>
            <Button variant="secondary" disabled={decide.isPending} onClick={() => setOpen(null)}>
              Cancel
            </Button>
            <Button type="submit" form="decline-leave" variant="danger" pending={decide.isPending}>
              Decline leave
            </Button>
          </>
        }
      >
        <form id="decline-leave" noValidate onSubmit={decline}>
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

/** One caregiver's request for time off, with the visits it affects and the decision (FR-LV-2). */
export function LeaveRequestPage() {
  const { id = '' } = useParams();
  useDocumentTitle('Leave request');
  if (!isId(id)) return <Missing />;
  return <Loaded id={Number(id)} />;
}

function Missing() {
  return (
    <>
      <BackLink to="/leave">Leave</BackLink>
      <Notice tone="critical" title="There is no leave request at this address" />
    </>
  );
}

function Loaded({ id }: { id: number }) {
  const query = useLeaveRequest(id);

  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (query.isError) {
    if (isApiError(query.error) && query.error.status === 404) return <Missing />;
    return (
      <>
        <BackLink to="/leave">Leave</BackLink>
        <Notice
          tone="critical"
          role="alert"
          title="Could not load this leave request"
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

  const leave = query.data;
  return (
    <>
      <BackLink to="/leave">Leave</BackLink>
      <PageHeader
        title={`Leave for ${leave.caregiver.name}`}
        description={
          leave.status === 'pending'
            ? 'Patients named on this page are recorded as viewed in the activity log.'
            : undefined
        }
      />
      <div className="flex max-w-2xl flex-col gap-6">
        <RecordSection id="request" title="Request">
          <dl className="flex flex-col gap-3">
            <DetailRow term="Days">
              <LeaveDates leave={leave} />
            </DetailRow>
            <DetailRow term="Status">
              <LeaveStatusPill status={leave.status} />
            </DetailRow>
            <DetailRow term="Caregiver">
              <Link
                to={`/caregivers/${leave.caregiver.id}`}
                className="text-primary underline underline-offset-4"
              >
                {leave.caregiver.name}
              </Link>
            </DetailRow>
            <DetailRow term="Their reason">
              {leave.reason ?? <span className="text-ink-muted">Not given</span>}
            </DetailRow>
            <DetailRow term="Asked on">{formatDateTime(leave.created_at)}</DetailRow>
            {leave.decided_at ? (
              <DetailRow term="Decided on">{formatDateTime(leave.decided_at)}</DetailRow>
            ) : null}
            {leave.status === 'declined' ? (
              <DetailRow term="Why it was declined">
                {leave.decline_reason ?? <span className="text-ink-muted">Not recorded</span>}
              </DetailRow>
            ) : null}
          </dl>
        </RecordSection>
        {leave.status === 'pending' ? (
          <>
            <AffectedVisits leave={leave} />
            <Decision leave={leave} />
          </>
        ) : null}
      </div>
    </>
  );
}
