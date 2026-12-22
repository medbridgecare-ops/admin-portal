import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button, Dialog, Field, Input, Notice, toast } from '@/design-system';
import { describeError, isApiError } from '@/lib/api';
import { formatCalendarDate, formatTime, ukDateOf } from '@/lib/format/dates';
import { ConflictNotice, conflictsFrom } from '@/lib/ui/conflicts';
import { DetailRow } from '@/lib/ui/record';
import { useCancelVisit, useChangeVisit } from '../api';
import { COVER_REASONS, type Scope, type Visit, type VisitChanges } from '../types';
import { CaregiverChoices } from './caregiver-choices';
import { CareReportStatusPill } from '@/features/care-reports/components/report-status';
import { VisitStatusPill } from './visit-status';

type Mode = 'view' | 'edit' | 'cancel';

const link = 'text-primary underline underline-offset-4';

function ScopeChoice({ value, onChange }: { value: Scope; onChange: (scope: Scope) => void }) {
  const options: [Scope, string][] = [
    ['this', 'This visit only'],
    ['this_and_later', 'This visit and the later ones in the series'],
  ];
  return (
    <fieldset className="flex flex-col items-start gap-3">
      <legend className="mb-3 text-sm font-semibold text-ink">Apply to</legend>
      {options.map(([scope, label]) => (
        <label key={scope} className="inline-flex cursor-pointer items-start gap-2.5 text-sm">
          <input
            type="radio"
            name="scope"
            className="mt-0.5 size-[1.125rem] shrink-0 cursor-pointer accent-primary"
            checked={value === scope}
            onChange={() => onChange(scope)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

const sameIds = (a: number[], b: number[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/** The message to show above the form, when the refusal is not a list of clashes. */
function refusal(error: unknown): string {
  if (isApiError(error) && error.kind === 'validation') {
    const messages = Object.values(error.errors ?? {}).flat();
    if (messages.length > 0) return messages.join(' ');
  }
  return describeError(error);
}

function EditVisit({
  visit,
  onBack,
  onDone,
}: {
  visit: Visit;
  onBack: () => void;
  onDone: () => void;
}) {
  const change = useChangeVisit(visit.id);
  const initial = {
    date: ukDateOf(visit.starts_at),
    start: formatTime(visit.starts_at),
    end: formatTime(visit.ends_at),
    caregivers: visit.caregivers.map((caregiver) => caregiver.id),
  };
  const [scope, setScope] = useState<Scope>('this');
  const [date, setDate] = useState(initial.date);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [caregivers, setCaregivers] = useState(initial.caregivers);
  const [error, setError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<string[]>([]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setConflicts([]);
    if (!date || !start || !end) return setError('Enter the date, start time and end time.');
    if (end <= start) return setError('The visit must end after it starts, on the same day.');
    if (caregivers.length === 0) return setError('Choose at least one caregiver.');

    // Only what was changed is sent. With "this and later", anything sent is applied to every
    // later visit, so an untouched field would overwrite one-off arrangements on those visits.
    const changes: VisitChanges = { scope };
    if (scope === 'this' && date !== initial.date) changes.date = date;
    if (start !== initial.start || end !== initial.end) {
      changes.start_time = start;
      changes.end_time = end;
    }
    if (!sameIds(caregivers, initial.caregivers)) changes.caregiver_ids = caregivers;
    if (Object.keys(changes).length === 1) return onDone();

    change.mutate(changes, {
      onSuccess: ({ message }) => {
        toast.success(message);
        onDone();
      },
      onError: (failure) => {
        const clashes = conflictsFrom(failure);
        if (clashes.length > 0) setConflicts(clashes);
        else setError(refusal(failure));
      },
    });
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !change.isPending && onDone()}
      title="Edit visit"
      description={`${visit.patient.full_legal_name}, ${formatCalendarDate(initial.date)}`}
      footer={
        <>
          <Button variant="secondary" disabled={change.isPending} onClick={onBack}>
            Back
          </Button>
          <Button type="submit" form="edit-visit" pending={change.isPending}>
            Save visit
          </Button>
        </>
      }
    >
      <form id="edit-visit" noValidate onSubmit={submit} className="flex flex-col gap-5">
        <ConflictNotice title="Nothing was saved, because of these clashes" conflicts={conflicts} />
        {error ? (
          <Notice tone="critical" role="alert" title="Nothing was saved">
            {error}
          </Notice>
        ) : null}
        {visit.series_id !== null ? <ScopeChoice value={scope} onChange={setScope} /> : null}
        {scope === 'this' ? (
          <Field label="Date" required>
            <Input
              type="date"
              className="tabular max-w-48"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
        ) : (
          <p className="text-sm text-ink-muted">
            Each visit keeps its own date. Only the fields you change here are applied to the later
            visits.
          </p>
        )}
        <div className="flex flex-wrap gap-5">
          <Field label="Starts" required>
            <Input
              type="time"
              className="tabular w-36"
              value={start}
              onChange={(event) => setStart(event.target.value)}
            />
          </Field>
          <Field label="Ends" required>
            <Input
              type="time"
              className="tabular w-36"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
            />
          </Field>
        </div>
        <CaregiverChoices
          patientId={visit.patient.id}
          chosen={caregivers}
          onChange={setCaregivers}
          current={visit.caregivers.map(({ id, name, cover_reason }) => ({
            id,
            name,
            note: cover_reason ? COVER_REASONS[cover_reason] : undefined,
          }))}
        />
      </form>
    </Dialog>
  );
}

function CancelVisit({
  visit,
  onBack,
  onDone,
}: {
  visit: Visit;
  onBack: () => void;
  onDone: () => void;
}) {
  const cancel = useCancelVisit(visit.id);
  const [scope, setScope] = useState<Scope>('this');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    setError(null);
    cancel.mutate(scope, {
      onSuccess: ({ message }) => {
        toast.success(message);
        onDone();
      },
      onError: (failure) => setError(refusal(failure)),
    });
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !cancel.isPending && onDone()}
      title="Cancel visit"
      description={`${visit.patient.full_legal_name}, ${formatCalendarDate(ukDateOf(visit.starts_at))}, ${formatTime(visit.starts_at)} to ${formatTime(visit.ends_at)}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" disabled={cancel.isPending} onClick={onBack}>
            Keep visit
          </Button>
          <Button variant="danger" pending={cancel.isPending} onClick={submit}>
            {scope === 'this' ? 'Cancel visit' : 'Cancel visits'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5 text-sm text-ink">
        {error ? (
          <Notice tone="critical" role="alert" title="Nothing was cancelled">
            {error}
          </Notice>
        ) : null}
        {visit.series_id !== null ? <ScopeChoice value={scope} onChange={setScope} /> : null}
        <p>The caregivers are notified. A cancelled visit cannot be restored.</p>
      </div>
    </Dialog>
  );
}

/** One visit: its details, and editing or cancelling it while it is still to start. */
export function VisitDialog({ visit, onClose }: { visit: Visit; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>('view');
  const back = () => setMode('view');
  if (mode === 'edit') return <EditVisit visit={visit} onBack={back} onDone={onClose} />;
  if (mode === 'cancel') return <CancelVisit visit={visit} onBack={back} onDone={onClose} />;

  const changeable = visit.status === 'planned' && new Date(visit.starts_at) > new Date();
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Visit to ${visit.patient.full_legal_name}`}
      footer={
        changeable ? (
          <>
            <Button variant="secondary" onClick={() => setMode('cancel')}>
              Cancel visit
            </Button>
            <Button onClick={() => setMode('edit')}>Edit visit</Button>
          </>
        ) : null
      }
    >
      <dl className="flex flex-col gap-3">
        <DetailRow term="Date">{formatCalendarDate(ukDateOf(visit.starts_at))}</DetailRow>
        <DetailRow term="Time">
          <span className="tabular">
            {formatTime(visit.starts_at)} to {formatTime(visit.ends_at)}
          </span>
        </DetailRow>
        <DetailRow term="Status">
          <VisitStatusPill status={visit.status} />
        </DetailRow>
        <DetailRow term="Repeats">
          {visit.series_id === null ? 'One-off visit' : 'Part of a weekly series'}
        </DetailRow>
        <DetailRow term="Patient">
          <Link className={link} to={`/patients/${visit.patient.id}`}>
            {visit.patient.full_legal_name}
          </Link>
        </DetailRow>
        <DetailRow term={visit.caregivers.length === 1 ? 'Caregiver' : 'Caregivers'}>
          <ul className="flex flex-col gap-1">
            {visit.caregivers.map((caregiver) => (
              <li key={caregiver.id}>
                <Link className={link} to={`/caregivers/${caregiver.id}`}>
                  {caregiver.name}
                </Link>
                {caregiver.cover_reason ? (
                  <span className="font-semibold text-critical">
                    {' '}
                    Needs cover: {COVER_REASONS[caregiver.cover_reason]}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </DetailRow>
        {visit.care_reports.length > 0 ? (
          <DetailRow term="Care reports">
            <ul className="flex flex-col gap-2">
              {visit.care_reports.map((report) => {
                const caregiver = visit.caregivers.find((c) => c.id === report.caregiver_id);
                return (
                  <li key={report.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <CareReportStatusPill status={report.status} />
                    <span>{caregiver?.name ?? 'A caregiver'}</span>
                    <Link className={link} to={`/care-reports/${report.id}`}>
                      Open report
                    </Link>
                  </li>
                );
              })}
            </ul>
          </DetailRow>
        ) : null}
      </dl>
    </Dialog>
  );
}
