import { useQuery } from '@tanstack/react-query';
import { addDays, format, parseISO } from 'date-fns';
import { Link } from 'react-router';
import { Button, Notice, Skeleton } from '@/design-system';
import { api, describeError } from '@/lib/api';
import { formatCalendarRange, formatDateTime } from '@/lib/format/dates';

interface Waiting {
  leave_requests: { pending: number };
  visits: { needs_cover: number; next_starts_at: string | null };
  care_reports: { awaiting_review: number };
  timesheets: {
    awaiting_review: number;
    awaiting_approval: number;
    weeks: { week_starts_on: string; awaiting_review: number; awaiting_approval: number }[];
  };
}

interface Item {
  to: string;
  label: string;
  detail?: string;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Most urgent first: a visit nobody can make, then people and reports waiting for an answer, then pay. */
function itemsFrom({ visits, leave_requests, care_reports, timesheets }: Waiting): Item[] {
  const items: Item[] = [];
  if (visits.needs_cover > 0)
    items.push({
      to: '/schedule?view=needs-cover',
      label: count(visits.needs_cover, 'visit needs cover', 'visits need cover'),
      detail: visits.next_starts_at
        ? `The soonest is ${formatDateTime(visits.next_starts_at)}`
        : undefined,
    });
  if (leave_requests.pending > 0)
    items.push({
      to: '/leave?status=pending',
      label: count(
        leave_requests.pending,
        'leave request is waiting for a decision',
        'leave requests are waiting for a decision',
      ),
    });
  if (care_reports.awaiting_review > 0)
    items.push({
      to: '/care-reports?status=submitted',
      label: count(
        care_reports.awaiting_review,
        'care report is waiting for review',
        'care reports are waiting for review',
      ),
    });
  for (const week of timesheets.weeks) {
    const parts = [
      week.awaiting_review > 0 ? `${week.awaiting_review} to review` : null,
      week.awaiting_approval > 0 ? `${week.awaiting_approval} to approve` : null,
    ].filter(Boolean);
    if (parts.length === 0) continue;
    const end = format(addDays(parseISO(week.week_starts_on), 6), 'yyyy-MM-dd');
    items.push({
      to: `/timesheets?week=${week.week_starts_on}`,
      label: `Timesheets for ${formatCalendarRange(week.week_starts_on, end)}`,
      detail: parts.join(', '),
    });
  }
  return items;
}

/** The home page's work queue. Counts only: the API names no patient or caregiver here. */
export function NeedsAttention() {
  const query = useQuery({
    queryKey: ['needs-attention'],
    queryFn: ({ signal }) => api.get<Waiting>('/admin/needs-attention', { signal }),
  });

  let body;
  if (query.isPending) body = <Skeleton className="h-16 w-full" />;
  else if (query.isError)
    body = (
      <Notice
        tone="critical"
        title="Could not check what needs your attention"
        action={
          <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
            Try again
          </Button>
        }
      >
        {describeError(query.error)}
      </Notice>
    );
  else {
    const items = itemsFrom(query.data);
    body =
      items.length === 0 ? (
        <p className="text-sm text-ink-muted">
          No visits need cover, and no leave requests, care reports or timesheets are waiting.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-surface border border-line bg-surface">
          {items.map((item) => (
            <li key={item.to} className="flex flex-col gap-0.5 px-5 py-3">
              <Link
                to={item.to}
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                {item.label}
              </Link>
              {item.detail ? <span className="text-sm text-ink-muted">{item.detail}</span> : null}
            </li>
          ))}
        </ul>
      );
  }

  return (
    <section aria-labelledby="needs-attention" className="flex flex-col gap-3">
      <h2 id="needs-attention" className="text-lg font-semibold text-ink">
        Needs your attention
      </h2>
      {body}
    </section>
  );
}
