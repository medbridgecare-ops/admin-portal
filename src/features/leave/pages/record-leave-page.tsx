import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import {
  Button,
  Field,
  Input,
  Notice,
  PageHeader,
  Skeleton,
  Textarea,
  toast,
} from '@/design-system';
import { useCaregiver } from '@/features/caregivers/api';
import { CaregiverPicker } from '@/features/caregivers/components/caregiver-picker';
import { describeError, isApiError } from '@/lib/api';
import { formErrorFrom } from '@/lib/api/form-errors';
import { calendarDaysInclusive, formatCalendarRange } from '@/lib/format/dates';
import { isId } from '@/lib/list/use-list-params';
import { ConflictNotice, conflictsFrom } from '@/lib/ui/conflicts';
import { BackLink } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useRecordLeave } from '../api';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The API's rules (StoreLeaveRequestRequest): whole days, last day on or after the first. */
const leaveSchema = z
  .object({
    starts_on: z.string().regex(DATE, 'Enter the first day of leave.'),
    ends_on: z.string().regex(DATE, 'Enter the last day of leave.'),
    reason: z.string().trim().max(500, 'Use 500 characters or fewer.'),
  })
  .refine((value) => value.ends_on >= value.starts_on, {
    path: ['ends_on'],
    message: 'The last day must be the same as or after the first day.',
  });

type LeaveForm = z.infer<typeof leaveSchema>;
const leaveFields = ['starts_on', 'ends_on', 'reason'] as const;

interface Chosen {
  id: number;
  name: string;
  email: string;
}

/** Why a caregiver chosen before arriving (from their record) cannot be used. */
function PresetProblem({
  query,
  onChange,
}: {
  query: ReturnType<typeof useCaregiver>;
  onChange: () => void;
}) {
  if (query.isPending) return <Skeleton className="h-14 w-full" />;
  const action = (
    <Button variant="secondary" size="sm" onClick={onChange}>
      Choose another caregiver
    </Button>
  );
  if (query.isError) {
    return (
      <Notice tone="critical" title="Could not load the caregiver" action={action}>
        {describeError(query.error)}
      </Notice>
    );
  }
  return (
    <Notice tone="caution" title={`${query.data.name} is deactivated`} action={action}>
      Leave can only be recorded for active caregivers.
    </Notice>
  );
}

export function RecordLeavePage() {
  useDocumentTitle('Record leave');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const presetParam = params.get('caregiver');
  const presetId = presetParam && isId(presetParam) ? Number(presetParam) : null;
  const backTo = presetId ? `/caregivers/${presetId}` : '/leave';

  const [usePreset, setUsePreset] = useState(presetId !== null);
  const [picked, setPicked] = useState<Chosen | null>(null);
  const preset = useCaregiver(presetId ?? 0, { enabled: usePreset && presetId !== null });
  const caregiver: Chosen | null =
    picked ?? (usePreset && preset.data?.status === 'active' ? preset.data : null);
  const [formError, setFormError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const record = useRecordLeave();
  const form = useForm<LeaveForm>({
    resolver: zodResolver(leaveSchema),
    defaultValues: { starts_on: '', ends_on: '', reason: '' },
  });
  const { errors } = form.formState;
  const [startsOn, endsOn] = useWatch({ control: form.control, name: ['starts_on', 'ends_on'] });
  const validRange = DATE.test(startsOn) && DATE.test(endsOn) && endsOn >= startsOn;
  const days = validRange ? calendarDaysInclusive(startsOn, endsOn) : 0;

  const chooseAgain = () => {
    setUsePreset(false);
    setPicked(null);
    setFormError(null);
    setConflicts([]);
  };

  const submit = form.handleSubmit((values) => {
    if (!caregiver) {
      setFormError('Choose the caregiver who is taking leave.');
      return;
    }
    setFormError(null);
    setConflicts([]);
    record.mutate(
      {
        caregiver_id: caregiver.id,
        starts_on: values.starts_on,
        ends_on: values.ends_on,
        reason: values.reason || null,
      },
      {
        onSuccess: () => {
          toast.success(`Leave recorded for ${caregiver.name}`);
          navigate(backTo, { replace: true });
        },
        onError: (error) => {
          // Visits booked on these days: all of them are listed, so they can be sorted in one go.
          const booked = conflictsFrom(error);
          if (booked.length > 0) return setConflicts(booked);
          // caregiver_id has no field here: it was deactivated since being chosen.
          if (isApiError(error) && error.messageFor('caregiver_id')) {
            setFormError(error.messageFor('caregiver_id') ?? null);
            return;
          }
          setFormError(formErrorFrom(error, form.setError, leaveFields));
        },
      },
    );
  });

  return (
    <>
      <PageHeader
        before={<BackLink to={backTo}>{presetId ? 'Caregiver' : 'Leave'}</BackLink>}
        title="Record leave"
        description="Leave is approved as soon as you record it. It cannot be changed or cancelled yet, so check the dates before saving."
      />

      <form noValidate onSubmit={submit} className="flex max-w-xl flex-col gap-6">
        <ConflictNotice
          title="The leave was not recorded, because visits are booked on these days"
          conflicts={conflicts}
        />
        {formError ? (
          <Notice tone="critical" role="alert" title="The leave was not recorded">
            {formError}
          </Notice>
        ) : null}

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-base font-semibold text-ink">Caregiver</legend>
          {caregiver ? (
            <div className="flex items-center justify-between gap-3 rounded-control border border-line-strong bg-surface px-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold text-ink">{caregiver.name}</p>
                <p className="truncate text-sm text-ink-muted">{caregiver.email}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={chooseAgain}>
                Change
              </Button>
            </div>
          ) : usePreset && presetId ? (
            <PresetProblem query={preset} onChange={chooseAgain} />
          ) : (
            <CaregiverPicker
              actionLabel="Choose"
              onChoose={(chosen) => {
                setPicked(chosen);
                setFormError(null);
              }}
            />
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-5">
          <legend className="mb-3 text-base font-semibold text-ink">Dates</legend>
          <div className="flex flex-wrap gap-5">
            <Field label="First day" required error={errors.starts_on?.message}>
              <Input type="date" className="tabular w-48" {...form.register('starts_on')} />
            </Field>
            <Field label="Last day" required error={errors.ends_on?.message}>
              <Input
                type="date"
                min={startsOn || undefined}
                className="tabular w-48"
                {...form.register('ends_on')}
              />
            </Field>
          </div>
          <p className="text-sm text-ink" aria-live="polite">
            {validRange
              ? `${days} ${days === 1 ? 'day' : 'days'}: ${formatCalendarRange(startsOn, endsOn, { weekday: true })}. Both days are included.`
              : 'Whole days. The first and last days are both included.'}
          </p>
        </fieldset>

        <Field
          label="Reason"
          hint="A few words, such as ‘Annual leave’. Leave out health details: this is not the place for them."
          error={errors.reason?.message}
        >
          <Textarea rows={3} maxLength={500} {...form.register('reason')} />
        </Field>

        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="submit" pending={record.isPending}>
            Record leave
          </Button>
          <Button asChild variant="secondary">
            <Link to={backTo}>Cancel</Link>
          </Button>
        </div>
      </form>
    </>
  );
}
