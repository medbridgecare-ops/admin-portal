import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch, type Path } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import {
  Button,
  Checkbox,
  Field,
  Input,
  Notice,
  PageHeader,
  Skeleton,
  toast,
} from '@/design-system';
import { usePatient } from '@/features/patients/api';
import { describeError, isApiError } from '@/lib/api';
import { ukToday } from '@/lib/format/dates';
import { isId } from '@/lib/list/use-list-params';
import { ConflictNotice, conflictsFrom } from '@/lib/ui/conflicts';
import { BackLink } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useScheduleVisits } from '../api';
import { CaregiverChoices } from '../components/caregiver-choices';
import { PatientPicker } from '../components/patient-picker';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** The simple rules from StoreShiftRequest. Clashes, leave and assignment are the API's to check. */
const schema = z
  .object({
    date: z.string().regex(DATE, 'Enter the date of the visit.'),
    start_time: z.string().regex(TIME, 'Enter the start time.'),
    end_time: z.string().regex(TIME, 'Enter the end time.'),
    repeats: z.boolean(),
    weekdays: z.array(z.number()),
    until: z.string(),
  })
  .superRefine((value, context) => {
    const issue = (path: string, message: string) =>
      context.addIssue({ code: 'custom', path: [path], message });
    if (
      TIME.test(value.start_time) &&
      TIME.test(value.end_time) &&
      value.end_time <= value.start_time
    )
      issue('end_time', 'The visit must end after it starts, on the same day.');
    if (!value.repeats) return;
    if (value.weekdays.length === 0) issue('weekdays', 'Choose at least one day of the week.');
    if (!DATE.test(value.until)) issue('until', 'Enter the last date of the series.');
    else if (value.until < value.date) issue('until', 'The last date cannot be before the first.');
  });

type Values = z.infer<typeof schema>;

/** Where each of the API's error keys is shown. */
const fieldFor: Record<string, Path<Values>> = {
  date: 'date',
  start_time: 'start_time',
  end_time: 'end_time',
  'repeat.weekdays': 'weekdays',
  'repeat.until': 'until',
};

interface Chosen {
  id: number;
  full_legal_name: string;
}

export function NewVisitPage() {
  useDocumentTitle('Schedule visit');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const presetParam = params.get('patient');
  const presetId = presetParam && isId(presetParam) ? Number(presetParam) : null;

  const [usePreset, setUsePreset] = useState(presetId !== null);
  const [picked, setPicked] = useState<Chosen | null>(null);
  const preset = usePatient(presetId ?? 0, usePreset && presetId !== null);
  const patient: Chosen | null =
    picked ?? (usePreset && preset.data?.status === 'active' ? preset.data : null);

  const [caregivers, setCaregivers] = useState<number[]>([]);
  const [caregiverError, setCaregiverError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const schedule = useScheduleVisits();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: '',
      start_time: '',
      end_time: '',
      repeats: false,
      weekdays: [],
      until: '',
    },
  });
  const { errors } = form.formState;
  const repeats = useWatch({ control: form.control, name: 'repeats' });

  const chooseAgain = () => {
    setUsePreset(false);
    setPicked(null);
    setCaregivers([]);
    setCaregiverError(null);
    setFormError(null);
    setConflicts([]);
  };

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    setConflicts([]);
    setCaregiverError(null);
    if (!patient) return setFormError('Choose the patient to visit.');
    if (caregivers.length === 0) return setCaregiverError('Choose at least one caregiver.');
    schedule.mutate(
      {
        patient_id: patient.id,
        caregiver_ids: caregivers,
        date: values.date,
        start_time: values.start_time,
        end_time: values.end_time,
        ...(values.repeats
          ? { repeat: { weekdays: [...values.weekdays].sort(), until: values.until } }
          : {}),
      },
      {
        onSuccess: ({ message }) => {
          toast.success(message);
          navigate(`/schedule?week=${values.date}&patient=${patient.id}`, { replace: true });
        },
        onError: (error) => {
          if (!isApiError(error) || error.kind !== 'validation' || !error.errors) {
            return setFormError(describeError(error));
          }
          setConflicts(conflictsFrom(error));
          const rest: string[] = [];
          for (const [key, messages] of Object.entries(error.errors)) {
            const field = fieldFor[key];
            if (key === 'conflicts') continue;
            else if (key.startsWith('caregiver_ids')) setCaregiverError(messages.join(' '));
            else if (field && messages[0]) form.setError(field, { message: messages[0] });
            else rest.push(...messages);
          }
          if (rest.length > 0) setFormError(rest.join(' '));
        },
      },
    );
  });

  return (
    <>
      <PageHeader
        before={<BackLink to="/schedule">Schedule</BackLink>}
        title="Schedule visit"
        description="Dates and times are UK time. The caregivers are notified when you save."
      />

      <form noValidate onSubmit={submit} className="flex max-w-xl flex-col gap-8">
        <ConflictNotice
          title="Nothing was scheduled, because of these clashes"
          conflicts={conflicts}
        />
        {formError ? (
          <Notice tone="critical" role="alert" title="Nothing was scheduled">
            {formError}
          </Notice>
        ) : null}

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-base font-semibold text-ink">Patient</legend>
          {patient ? (
            <div className="flex items-center justify-between gap-3 rounded-control border border-line-strong bg-surface px-4 py-3">
              <p className="min-w-0 font-semibold text-ink">{patient.full_legal_name}</p>
              <Button variant="ghost" size="sm" onClick={chooseAgain}>
                Change
              </Button>
            </div>
          ) : usePreset && presetId ? (
            preset.isPending ? (
              <Skeleton className="h-14 w-full" />
            ) : (
              <Notice
                tone={preset.isError ? 'critical' : 'caution'}
                title={
                  preset.isError ? 'Could not load the patient' : 'This patient is deactivated'
                }
                action={
                  <Button variant="secondary" size="sm" onClick={chooseAgain}>
                    Choose another patient
                  </Button>
                }
              >
                {preset.isError
                  ? describeError(preset.error)
                  : 'Visits can only be scheduled for active patients.'}
              </Notice>
            )
          ) : (
            <PatientPicker
              onChoose={(chosen) => {
                setPicked(chosen);
                setFormError(null);
              }}
            />
          )}
        </fieldset>

        {patient ? (
          <CaregiverChoices
            patientId={patient.id}
            chosen={caregivers}
            onChange={(ids) => {
              setCaregivers(ids);
              setCaregiverError(null);
            }}
            error={caregiverError}
          />
        ) : null}

        <fieldset className="flex flex-col gap-5">
          <legend className="mb-3 text-base font-semibold text-ink">When</legend>
          <Field label={repeats ? 'First date' : 'Date'} required error={errors.date?.message}>
            <Input
              type="date"
              min={ukToday()}
              className="tabular max-w-48"
              {...form.register('date')}
            />
          </Field>
          <div className="flex flex-wrap gap-5">
            <Field label="Starts" required error={errors.start_time?.message}>
              <Input type="time" className="tabular w-36" {...form.register('start_time')} />
            </Field>
            <Field label="Ends" required error={errors.end_time?.message}>
              <Input type="time" className="tabular w-36" {...form.register('end_time')} />
            </Field>
          </div>
          <div>
            <Checkbox label="Repeat every week" {...form.register('repeats')} />
          </div>
          {repeats ? (
            <>
              <Controller
                control={form.control}
                name="weekdays"
                render={({ field }) => (
                  <fieldset className="flex flex-col items-start gap-3">
                    <legend className="mb-3 text-sm font-semibold text-ink">
                      On these days{' '}
                      <span className="text-xs font-normal text-ink-muted">Required</span>
                    </legend>
                    <div className="flex flex-wrap gap-x-5 gap-y-3">
                      {WEEKDAYS.map((day, index) => (
                        <Checkbox
                          key={day}
                          label={day}
                          checked={field.value.includes(index + 1)}
                          onChange={(event) =>
                            field.onChange(
                              event.target.checked
                                ? [...field.value, index + 1]
                                : field.value.filter((value) => value !== index + 1),
                            )
                          }
                        />
                      ))}
                    </div>
                    {errors.weekdays?.message ? (
                      <p role="alert" className="text-xs font-semibold text-critical">
                        {errors.weekdays.message}
                      </p>
                    ) : null}
                  </fieldset>
                )}
              />
              <Field
                label="Last date"
                required
                hint="Included. A series can run for up to one year."
                error={errors.until?.message}
              >
                <Input type="date" className="tabular max-w-48" {...form.register('until')} />
              </Field>
            </>
          ) : null}
        </fieldset>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" pending={schedule.isPending}>
            {repeats ? 'Schedule visits' : 'Schedule visit'}
          </Button>
          <Button asChild variant="secondary">
            <Link to="/schedule">Cancel</Link>
          </Button>
        </div>
      </form>
    </>
  );
}
