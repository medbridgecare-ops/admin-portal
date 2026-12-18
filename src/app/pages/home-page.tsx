import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import { enGB } from 'date-fns/locale';
import { Link } from 'react-router';
import { Button, Notice, Skeleton } from '@/design-system';
import { useActivityLog } from '@/features/activity-log/api';
import {
  actionLabel,
  relatedOf,
  subjectOf,
  type RecordRef,
} from '@/features/activity-log/describe';
import type { ActivityEntry } from '@/features/activity-log/types';
import { useAdmin, useSession } from '@/features/auth/session';
import { describeError } from '@/lib/api';
import { formatDateTime, formatRelative, UK_TIME_ZONE } from '@/lib/format/dates';
import { useDocumentTitle } from '@/lib/use-document-title';
import { navigation } from '../navigation';
import { NeedsAttention } from './needs-attention';

const SHOWN = 6;

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Entries that say nothing about the work itself: sign-ins, and views that happened because a
 * list or record page was opened (a patient list logs every patient on it).
 */
function isNoise(entry: ActivityEntry): boolean {
  if (entry.action.startsWith('auth.')) return true;
  if (entry.action === 'patient.allergy.viewed' || entry.action === 'patient.medication.viewed')
    return true;
  return entry.action.endsWith('.viewed') && Boolean(entry.metadata?.via);
}

interface RecentRecord {
  record: RecordRef;
  entry: ActivityEntry;
}

/** The records you last worked on, each once, newest first. Only records with a page. */
export function recentRecords(entries: ActivityEntry[], limit = SHOWN): RecentRecord[] {
  const seen = new Set<string>();
  const result: RecentRecord[] = [];
  for (const entry of entries) {
    if (isNoise(entry)) continue;
    const subject = subjectOf(entry);
    const record = [subject, ...relatedOf(entry)].find((item) => item?.to);
    if (!record || seen.has(record.label)) continue;
    seen.add(record.label);
    result.push({ record, entry });
    if (result.length === limit) break;
  }
  return result;
}

function RecentWork() {
  const admin = useAdmin();
  const actorId = String(admin.user_id);
  const query = useActivityLog({
    perPage: 50,
    sort: [{ field: 'id', direction: 'desc' }],
    filter: { actor_id: actorId },
  });

  let body;
  if (query.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-busy>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-2/3" />
      </div>
    );
  } else if (query.isError) {
    body = (
      <Notice
        tone="critical"
        title="Could not load your recent work"
        action={
          <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
            Try again
          </Button>
        }
      >
        {describeError(query.error)}
      </Notice>
    );
  } else {
    const recent = recentRecords(query.data.data);
    body =
      recent.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Patients and caregivers you add, change or open will be listed here, so you can go
          straight back to them.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {recent.map(({ record, entry }) => (
            <li key={record.label} className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0">
              <Link
                to={record.to!}
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                {record.label}
              </Link>
              <span className="text-sm text-ink-muted">
                {actionLabel(entry.action)},{' '}
                <time dateTime={entry.created_at} title={formatDateTime(entry.created_at)}>
                  {formatRelative(entry.created_at)}
                </time>
              </span>
            </li>
          ))}
        </ul>
      );
  }

  return (
    <section aria-labelledby="recent" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="recent" className="text-lg font-semibold text-ink">
          Your recent work
        </h2>
        <Link
          to={`/activity-log?actor_id=${actorId}`}
          className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          All your activity
        </Link>
      </div>
      {body}
    </section>
  );
}

export function HomePage() {
  useDocumentTitle('Home');
  const admin = useAdmin();
  const { can } = useSession();
  const now = new TZDate(new Date(), UK_TIME_ZONE);
  const first = admin.name.split(' ')[0] ?? admin.name;
  const modules = navigation.filter(
    (item) => item.summary && (!item.permission || can(item.permission)),
  );
  const canReadLog = can('activity-log.read');

  return (
    <>
      <header className="flex flex-col gap-1 border-b border-line pb-5">
        <p className="text-sm text-ink-muted">
          {format(now, 'EEEE d MMMM yyyy', { locale: enGB })}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          {greeting(now.getHours())}, {first}
        </h1>
      </header>

      <NeedsAttention />

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="modules" className="flex flex-col gap-2">
          <h2 id="modules" className="sr-only">
            Where to go
          </h2>
          <ul className="flex flex-col divide-y divide-line rounded-surface border border-line bg-surface">
            {modules.map(({ to, label, icon: Icon, summary, start }) => (
              <li
                key={to}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 px-5 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
              >
                <Icon aria-hidden className="size-5 shrink-0 text-ink-muted" />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <Link
                    to={to}
                    className="font-semibold text-ink underline-offset-4 hover:text-primary hover:underline"
                  >
                    {label}
                  </Link>
                  <p className="text-sm text-ink-muted">{summary}</p>
                </div>
                {start ? (
                  <Button
                    asChild
                    variant="secondary"
                    size="sm"
                    className="col-start-2 justify-self-start sm:col-start-3"
                  >
                    <Link to={start.to}>{start.label}</Link>
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        {canReadLog ? <RecentWork /> : null}
      </div>
    </>
  );
}
