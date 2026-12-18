import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { Button, Notice, Skeleton } from '@/design-system';
import { describeError } from '@/lib/api';
import { RecordSection } from '@/lib/ui/record';
import { useLeave } from '../api';
import { LeaveDates } from './leave-dates';
import { LeaveStatusPill } from './leave-status';

const SHOWN = 5;

/** The caregiver's most recent leave, on their record, with a way to record more. */
export function LeavePanel({
  caregiverId,
  name,
  deactivated,
}: {
  caregiverId: number;
  name: string;
  deactivated: boolean;
}) {
  const query = useLeave({
    perPage: SHOWN,
    sort: [{ field: 'starts_on', direction: 'desc' }],
    filter: { caregiver_id: String(caregiverId) },
  });
  const first = name.split(' ')[0] ?? name;
  const total = query.data?.meta.total ?? 0;

  return (
    <RecordSection
      id="leave"
      title="Leave"
      description={deactivated ? undefined : 'Recorded leave is approved straight away.'}
      actions={
        deactivated ? null : (
          <Button asChild variant="secondary" size="sm">
            <Link to={`/leave/new?caregiver=${caregiverId}`}>
              <Plus aria-hidden />
              Record leave
            </Link>
          </Button>
        )
      }
    >
      {query.isPending ? (
        <div className="flex flex-col gap-2" aria-busy>
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-5 w-48" />
        </div>
      ) : query.isError ? (
        <Notice
          tone="critical"
          title="Could not load leave"
          action={
            <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        >
          {describeError(query.error)}
        </Notice>
      ) : query.data.data.length === 0 ? (
        <p className="text-sm text-ink-muted">No leave recorded for {first}.</p>
      ) : (
        <>
          <ul aria-label={`Leave for ${name}`} className="flex flex-col divide-y divide-line">
            {query.data.data.map((leave) => (
              <li
                key={leave.id}
                className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 text-sm">
                  <LeaveDates leave={leave} />
                  {leave.reason ? (
                    <p className="mt-1 text-ink [overflow-wrap:anywhere]">{leave.reason}</p>
                  ) : null}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <LeaveStatusPill status={leave.status} />
                  {leave.status === 'pending' ? (
                    <Link
                      to={`/leave/${leave.id}`}
                      className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      Review request
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          {total > SHOWN ? (
            <Link
              to={`/leave?caregiver_id=${caregiverId}`}
              className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              See all {total} leave records
            </Link>
          ) : null}
        </>
      )}
    </RecordSection>
  );
}
