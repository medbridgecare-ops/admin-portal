import { useState, type FormEvent } from 'react';
import { Button, Dialog, Field, Input, Notice, Select, Textarea, toast } from '@/design-system';
import {
  formatCalendarDate,
  formatDateTime,
  formatMinutes,
  formatTime,
  toUkLocalInput,
  ukDateOf,
  ukInstantsFor,
} from '@/lib/format/dates';
import { useAttendance, useSaveTime } from '../api';
import { refusal } from '../refusal';
import type { TimesheetDetail, TimesheetVisit } from '../types';

/**
 * One end of a visit, typed as UK wall-clock time. An untouched value keeps the exact recorded
 * timestamp. In the hour that repeats when the clocks go back, the admin says which one.
 */
function useTimeField(original: string | null) {
  const initial = original ? toUkLocalInput(original) : '';
  const [value, setValue] = useState(initial);
  const [occurrence, setOccurrence] = useState(0);
  const untouched = original !== null && value === initial;
  const instants = ukInstantsFor(value);
  return {
    value,
    setValue,
    occurrence,
    setOccurrence,
    ambiguous: !untouched && instants.length === 2,
    skipped: value !== '' && instants.length === 0,
    iso: untouched ? original : (instants[instants.length === 2 ? occurrence : 0] ?? null),
  };
}

function TimeField({ label, field }: { label: string; field: ReturnType<typeof useTimeField> }) {
  return (
    <div className="flex flex-col gap-3">
      <Field
        label={label}
        required
        error={
          field.skipped ? 'The clocks go forward then, so this time does not exist.' : undefined
        }
      >
        <Input
          type="datetime-local"
          className="tabular max-w-64"
          value={field.value}
          onChange={(event) => field.setValue(event.target.value)}
        />
      </Field>
      {field.ambiguous ? (
        <Field label={`${label}: the clocks go back then. Which time?`} required>
          <Select
            className="max-w-64"
            value={field.occurrence}
            onChange={(event) => field.setOccurrence(Number(event.target.value))}
          >
            <option value={0}>The first time, in summer time</option>
            <option value={1}>The second time, in winter time</option>
          </Select>
        </Field>
      ) : null}
    </div>
  );
}

function Corrections({ visit, caregiverId }: { visit: TimesheetVisit; caregiverId: number }) {
  const [open, setOpen] = useState(false);
  const query = useAttendance(visit.shift_id, open);
  const record = query.data?.find((item) => item.caregiver.id === caregiverId);
  if (!open)
    return (
      <Button variant="ghost" size="sm" className="self-start" onClick={() => setOpen(true)}>
        Show earlier corrections
      </Button>
    );
  if (query.isPending) return <p className="text-sm text-ink-muted">Loading corrections</p>;
  if (query.isError) return <p className="text-sm text-critical">{refusal(query.error)}</p>;
  if (!record || record.adjustments.length === 0)
    return <p className="text-sm text-ink-muted">These times have not been corrected before.</p>;
  return (
    <ul aria-label="Earlier corrections" className="flex flex-col gap-3 text-sm">
      {record.adjustments.map((adjustment, index) => (
        <li key={index} className="rounded-control bg-sunken px-3 py-2">
          <span className="tabular font-semibold">
            {formatDateTime(adjustment.clocked_in_at)} to{' '}
            {formatDateTime(adjustment.clocked_out_at)}
          </span>
          <span className="block [overflow-wrap:anywhere]">{adjustment.reason}</span>
          <span className="block text-ink-muted">
            {adjustment.adjusted_by.name}, {formatDateTime(adjustment.created_at)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Correct a caregiver's times on one visit, or enter them if they never clocked in (FR-HR-3). */
export function TimeDialog({
  timesheet,
  week,
  visit,
  onClose,
}: {
  timesheet: TimesheetDetail;
  week: string;
  visit: TimesheetVisit;
  onClose: () => void;
}) {
  const save = useSaveTime(timesheet.caregiver.id, week, visit);
  const entering = visit.attendance_record_id === null;
  const start = useTimeField(visit.clocked_in_at);
  // A missing clock-out starts empty: a suggested time could be approved for pay unread.
  const end = useTimeField(visit.clocked_out_at);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const minutes =
    start.iso && end.iso
      ? Math.floor((Date.parse(end.iso) - Date.parse(start.iso)) / 60_000)
      : null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!start.iso || !end.iso) return setError('Enter both the start and the end time.');
    if (Date.parse(end.iso) <= Date.parse(start.iso))
      return setError('The end time must be after the start time.');
    if (!reason.trim()) return setError('Enter a reason. It is kept with the hours.');
    save.mutate(
      { clocked_in_at: start.iso, clocked_out_at: end.iso, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(entering ? 'Hours entered' : 'Hours corrected');
          onClose();
        },
        onError: (failure) => setError(refusal(failure)),
      },
    );
  };

  const action = entering ? 'Enter hours' : 'Save correction';
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !save.isPending && onClose()}
      title={entering ? 'Enter hours' : 'Correct hours'}
      description={`${visit.patient.full_legal_name}, ${formatCalendarDate(ukDateOf(visit.scheduled_starts_at))}. Scheduled ${formatTime(visit.scheduled_starts_at)} to ${formatTime(visit.scheduled_ends_at)}.`}
      footer={
        <>
          <Button variant="secondary" disabled={save.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="visit-time" pending={save.isPending}>
            {action}
          </Button>
        </>
      }
    >
      <form id="visit-time" noValidate onSubmit={submit} className="flex flex-col gap-5">
        {error ? (
          <Notice tone="critical" role="alert" title="Nothing was saved">
            {error}
          </Notice>
        ) : null}
        {timesheet.status === 'reviewed' ? (
          <Notice tone="caution" title="This timesheet has been reviewed">
            Saving sends it back to be reviewed again.
          </Notice>
        ) : null}
        <p className="text-sm text-ink-muted">
          UK time.{' '}
          {entering
            ? 'The times are saved with your name and reason.'
            : 'The original times are kept, and your name and reason are saved with the correction.'}
        </p>
        <TimeField label="Started" field={start} />
        <TimeField label="Ended" field={end} />
        {minutes !== null && minutes > 0 ? (
          <p className="text-sm text-ink" aria-live="polite">
            That is <span className="tabular font-semibold">{formatMinutes(minutes)}</span>.
          </p>
        ) : null}
        <Field label="Reason" required>
          <Textarea
            value={reason}
            maxLength={500}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
        {entering ? null : <Corrections visit={visit} caregiverId={timesheet.caregiver.id} />}
      </form>
    </Dialog>
  );
}
