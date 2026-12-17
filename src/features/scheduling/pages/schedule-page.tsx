import { addDays, format, parseISO, startOfISOWeek } from 'date-fns';
import { enGB } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  Button,
  cn,
  Dialog,
  EmptyState,
  Notice,
  PageHeader,
  Pagination,
  Skeleton,
} from '@/design-system';
import { CaregiverPicker } from '@/features/caregivers/components/caregiver-picker';
import { describeError } from '@/lib/api';
import { formatCalendarRange, formatTime, ukDateOf, ukToday } from '@/lib/format/dates';
import { FilterChip } from '@/lib/list/filter-chip';
import { isId } from '@/lib/list/use-list-params';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useVisits } from '../api';
import { PatientPicker } from '../components/patient-picker';
import { VisitDialog } from '../components/visit-dialog';
import type { Visit } from '../types';

const toDate = (date: Date) => format(date, 'yyyy-MM-dd');

function mondayOf(value: string | null): string {
  const parsed = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseISO(value) : null;
  const day = parsed && !Number.isNaN(parsed.getTime()) ? parsed : parseISO(ukToday());
  return toDate(startOfISOWeek(day));
}

function VisitCard({
  visit,
  withDate = false,
  onOpen,
}: {
  visit: Visit;
  withDate?: boolean;
  onOpen: () => void;
}) {
  const cancelled = visit.status === 'cancelled';
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'flex w-full cursor-pointer flex-col gap-0.5 rounded-control border border-l-4 px-2.5 py-2 text-left text-xs hover:border-line-strong',
        visit.needs_cover
          ? 'border-critical/30 border-l-critical bg-critical-soft/50'
          : cancelled
            ? 'border-line border-l-line bg-sunken text-ink-muted'
            : 'border-line border-l-primary bg-surface',
      )}
    >
      <span className={cn('tabular font-semibold', cancelled && 'line-through')}>
        {withDate ? `${format(parseISO(ukDateOf(visit.starts_at)), 'EEE d MMM')}, ` : ''}
        {formatTime(visit.starts_at)}–{formatTime(visit.ends_at)}
      </span>
      <span className="text-sm font-semibold [overflow-wrap:anywhere]">
        {visit.patient.full_legal_name}
      </span>
      <span className="[overflow-wrap:anywhere]">
        {visit.caregivers.map((caregiver) => caregiver.name).join(', ')}
      </span>
      {visit.needs_cover ? (
        <span className="mt-0.5 flex items-center gap-1 font-semibold text-critical">
          <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
          Needs cover
        </span>
      ) : null}
      {cancelled ? <span className="font-semibold">Cancelled</span> : null}
      {visit.status === 'in_progress' ? <span className="font-semibold">In progress</span> : null}
      {visit.status === 'completed' ? <span className="font-semibold">Completed</span> : null}
    </button>
  );
}

function Week({
  monday,
  visits,
  onOpen,
}: {
  monday: string;
  visits: Visit[];
  onOpen: (visit: Visit) => void;
}) {
  const today = ukToday();
  return (
    <div className="grid gap-3 xl:grid-cols-7 xl:gap-2">
      {Array.from({ length: 7 }, (_, index) => {
        const date = toDate(addDays(parseISO(monday), index));
        const onDay = visits.filter((visit) => ukDateOf(visit.starts_at) === date);
        const label = format(parseISO(date), 'EEE d MMM', { locale: enGB });
        return (
          <section
            key={date}
            aria-label={label}
            className={cn(
              'flex min-w-0 flex-col gap-2 rounded-surface border bg-surface p-2 xl:min-h-48',
              date === today ? 'border-primary' : 'border-line',
            )}
          >
            <h2
              className={cn(
                'px-0.5 text-sm font-semibold',
                date === today ? 'text-primary' : 'text-ink',
              )}
            >
              {label}
              {date === today ? <span className="font-normal"> (today)</span> : null}
            </h2>
            {onDay.length === 0 ? (
              <p className="px-0.5 text-xs text-ink-muted">No visits</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {onDay.map((visit) => (
                  <li key={visit.id}>
                    <VisitCard visit={visit} onOpen={() => onOpen(visit)} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** The calendar: a week of visits, for everyone or for one patient or caregiver. */
export function SchedulePage() {
  useDocumentTitle('Schedule');
  const [params, setParams] = useSearchParams();
  const needsCover = params.get('view') === 'needs-cover';
  const monday = mondayOf(params.get('week'));
  const sunday = toDate(addDays(parseISO(monday), 6));
  const idParam = (name: string) => {
    const value = params.get(name);
    return value && isId(value) ? Number(value) : undefined;
  };
  const patientId = idParam('patient');
  const caregiverId = idParam('caregiver');
  const scopeKey = `${needsCover}|${monday}|${patientId}|${caregiverId}`;

  const [paging, setPaging] = useState({ key: scopeKey, page: 1 });
  const page = paging.key === scopeKey ? paging.page : 1;
  const [open, setOpen] = useState<Visit | null>(null);
  const [picking, setPicking] = useState<'patient' | 'caregiver' | null>(null);
  // Names learned from a picker, for the filter chips.
  const [names, setNames] = useState<Record<string, string>>({});

  const query = useVisits(
    needsCover
      ? { page, patientId, caregiverId, needsCover: true }
      : { page, patientId, caregiverId, from: monday, to: sunday },
  );
  const visits = query.data?.data ?? [];

  const update = (changes: Record<string, string | undefined>) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const [key, value] of Object.entries(changes)) {
          if (value === undefined) next.delete(key);
          else next.set(key, value);
        }
        return next;
      },
      { replace: true },
    );
  const shiftWeek = (days: number) => update({ week: toDate(addDays(parseISO(monday), days)) });
  const choose = (kind: 'patient' | 'caregiver', id: number, name: string) => {
    setNames((known) => ({ ...known, [`${kind}:${id}`]: name }));
    update({ [kind]: String(id) });
    setPicking(null);
  };

  const patientName =
    names[`patient:${patientId}`] ??
    visits.find((visit) => visit.patient.id === patientId)?.patient.full_legal_name ??
    `Patient ${patientId}`;
  const caregiverName =
    names[`caregiver:${caregiverId}`] ??
    visits.flatMap((visit) => visit.caregivers).find((c) => c.id === caregiverId)?.name ??
    `Caregiver ${caregiverId}`;

  const view = (cover: boolean, label: string) => (
    <Button
      variant={needsCover === cover ? 'primary' : 'secondary'}
      size="sm"
      aria-pressed={needsCover === cover}
      onClick={() => update({ view: cover ? 'needs-cover' : undefined })}
    >
      {label}
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Schedule"
        description="Visits to patients, in UK time. Patients shown here are recorded as viewed in the activity log."
        actions={
          <Button asChild>
            <Link to={patientId ? `/schedule/new?patient=${patientId}` : '/schedule/new'}>
              <Plus aria-hidden />
              Schedule visit
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1" role="group" aria-label="View">
          {view(false, 'Week')}
          {view(true, 'Needs cover')}
        </div>
        {needsCover ? null : (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="px-2"
              aria-label="Previous week"
              onClick={() => shiftWeek(-7)}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="px-2"
              aria-label="Next week"
              onClick={() => shiftWeek(7)}
            >
              <ChevronRight aria-hidden />
            </Button>
            <Button variant="secondary" size="sm" onClick={() => update({ week: undefined })}>
              This week
            </Button>
            <p className="tabular text-sm font-semibold text-ink" aria-live="polite">
              {formatCalendarRange(monday, sunday)}
            </p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
          {patientId ? (
            <FilterChip
              label="Patient"
              removeLabel="Show visits for every patient"
              onRemove={() => update({ patient: undefined })}
            >
              {patientName}
            </FilterChip>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setPicking('patient')}>
              Filter by patient
            </Button>
          )}
          {caregiverId ? (
            <FilterChip
              label="Caregiver"
              removeLabel="Show visits for every caregiver"
              onRemove={() => update({ caregiver: undefined })}
            >
              {caregiverName}
            </FilterChip>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setPicking('caregiver')}>
              Filter by caregiver
            </Button>
          )}
        </div>
      </div>

      {query.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : query.isError ? (
        <Notice
          tone="critical"
          role="alert"
          title="Could not load the schedule"
          action={
            <Button variant="secondary" onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        >
          {describeError(query.error)}
        </Notice>
      ) : (
        <>
          {!needsCover ? (
            <Week monday={monday} visits={visits} onOpen={setOpen} />
          ) : visits.length === 0 ? (
            <EmptyState title="No visits need cover">
              Upcoming visits appear here if a caregiver on them is deactivated, is no longer
              assigned to the patient, or has had their app access revoked.
            </EmptyState>
          ) : (
            <ul className="flex max-w-xl flex-col gap-2">
              {visits.map((visit) => (
                <li key={visit.id}>
                  <VisitCard visit={visit} withDate onOpen={() => setOpen(visit)} />
                </li>
              ))}
            </ul>
          )}
          {query.data.meta.last_page > 1 ? (
            <Pagination
              page={query.data.meta.current_page}
              lastPage={query.data.meta.last_page}
              perPage={query.data.meta.per_page}
              total={query.data.meta.total}
              noun="visits"
              onPageChange={(next) => setPaging({ key: scopeKey, page: next })}
            />
          ) : null}
        </>
      )}

      {open ? <VisitDialog visit={open} onClose={() => setOpen(null)} /> : null}
      <Dialog
        open={picking === 'patient'}
        onOpenChange={(next) => !next && setPicking(null)}
        title="Filter by patient"
      >
        <PatientPicker
          onChoose={(patient) => choose('patient', patient.id, patient.full_legal_name)}
        />
      </Dialog>
      <Dialog
        open={picking === 'caregiver'}
        onOpenChange={(next) => !next && setPicking(null)}
        title="Filter by caregiver"
      >
        <CaregiverPicker
          actionLabel="Choose"
          onChoose={(caregiver) => choose('caregiver', caregiver.id, caregiver.name)}
        />
      </Dialog>
    </>
  );
}
