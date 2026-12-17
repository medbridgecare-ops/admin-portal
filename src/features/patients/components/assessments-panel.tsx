import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  Button,
  Dialog,
  Field,
  Input,
  Notice,
  Pagination,
  Select,
  Skeleton,
  Textarea,
  toast,
} from '@/design-system';
import { describeError } from '@/lib/api';
import { formErrorFrom } from '@/lib/api/form-errors';
import { formatCalendarDate, ukToday } from '@/lib/format/dates';
import { DetailRow, RecordSection } from '@/lib/ui/record';
import { useAssessments, useRecordAssessment } from '../api';
import {
  ACTIVITY_LABELS,
  ACTIVITY_LEVEL_LABELS,
  type ActivityLevel,
  type AssessedActivity,
  type Assessment,
  type AssessmentInput,
} from '../types';

const activities = Object.keys(ACTIVITY_LABELS) as AssessedActivity[];

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .transform((value) => value || null);

const schema = z.object({
  assessed_on: z
    .string()
    .min(1, 'Enter the date of the assessment.')
    .refine((value) => value <= ukToday(), 'The assessment date cannot be in the future.'),
  activities: z.record(z.string(), z.string()).transform((levels) => {
    const assessed = Object.fromEntries(Object.entries(levels).filter(([, level]) => level));
    return Object.keys(assessed).length > 0
      ? (assessed as Partial<Record<AssessedActivity, ActivityLevel>>)
      : null;
  }),
  mobility_aids: text(2000),
  falls_past_six_months: z
    .string()
    .trim()
    .regex(/^\d{0,3}$/, 'Enter a whole number from 0 to 999.')
    .transform((value) => (value ? Number(value) : null)),
  weight_bearing_status: text(255),
  dietary_restrictions: text(2000),
  cognitive_status: text(2000),
  behavioural_status: text(2000),
  sensory_impairments: text(2000),
});
type Values = z.input<typeof schema>;

const blank = (): Values => ({
  assessed_on: ukToday(),
  activities: Object.fromEntries(activities.map((activity) => [activity, ''])),
  mobility_aids: '',
  falls_past_six_months: '',
  weight_bearing_status: '',
  dietary_restrictions: '',
  cognitive_status: '',
  behavioural_status: '',
  sensory_impairments: '',
});

const notes = [
  ['mobility_aids', 'Mobility aids'],
  ['dietary_restrictions', 'Dietary restrictions'],
  ['cognitive_status', 'Cognition'],
  ['behavioural_status', 'Behaviour'],
  ['sensory_impairments', 'Sensory impairments'],
] as const;

function RecordAssessmentDialog({
  patientId,
  onClose,
}: {
  patientId: number;
  onClose: () => void;
}) {
  const record = useRecordAssessment(patientId);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values, unknown, AssessmentInput>({
    resolver: zodResolver(schema),
    defaultValues: blank(),
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    record.mutate(values, {
      onSuccess: () => {
        toast.success('Assessment recorded');
        onClose();
      },
      // "Record at least one finding" comes back under `activities`, so it shows above the form.
      onError: (error) =>
        setFormError(
          formErrorFrom(error, form.setError, [
            'assessed_on',
            'mobility_aids',
            'falls_past_six_months',
            'weight_bearing_status',
            'dietary_restrictions',
            'cognitive_status',
            'behavioural_status',
            'sensory_impairments',
          ]),
        ),
    });
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !record.isPending && onClose()}
      title="Record assessment"
      description="Caregivers see only the newest assessment, so record everything that applies now. It cannot be changed or removed afterwards."
      footer={
        <>
          <Button variant="secondary" disabled={record.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="record-assessment" pending={record.isPending}>
            Record assessment
          </Button>
        </>
      }
    >
      <form id="record-assessment" noValidate onSubmit={submit} className="flex flex-col gap-5">
        {formError ? (
          <Notice tone="critical" role="alert" title="The assessment was not recorded">
            {formError}
          </Notice>
        ) : null}
        <Field label="Date of assessment" required error={errors.assessed_on?.message}>
          <Input
            type="date"
            max={ukToday()}
            className="max-w-48 tabular"
            {...form.register('assessed_on')}
          />
        </Field>
        <fieldset>
          <legend className="mb-4 text-base font-semibold text-ink">Daily activities</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {activities.map((activity) => (
              <Field key={activity} label={ACTIVITY_LABELS[activity]} hideRequirement>
                <Select {...form.register(`activities.${activity}`)}>
                  <option value="">Not assessed</option>
                  {Object.entries(ACTIVITY_LEVEL_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
            ))}
          </div>
        </fieldset>
        <Field label="Falls in the past 6 months" error={errors.falls_past_six_months?.message}>
          <Input
            inputMode="numeric"
            className="max-w-32 tabular"
            {...form.register('falls_past_six_months')}
          />
        </Field>
        <Field label="Weight-bearing status" error={errors.weight_bearing_status?.message}>
          <Input autoComplete="off" {...form.register('weight_bearing_status')} />
        </Field>
        {notes.map(([field, label]) => (
          <Field key={field} label={label} error={errors[field]?.message}>
            <Textarea rows={3} {...form.register(field)} />
          </Field>
        ))}
      </form>
    </Dialog>
  );
}

function AssessmentDetails({ assessment }: { assessment: Assessment }) {
  return (
    <dl className="flex flex-col gap-3 pt-3">
      {activities.map((activity) => {
        const level = assessment.activities?.[activity];
        return level ? (
          <DetailRow key={activity} term={ACTIVITY_LABELS[activity]}>
            {ACTIVITY_LEVEL_LABELS[level]}
          </DetailRow>
        ) : null;
      })}
      {assessment.falls_past_six_months !== null &&
      assessment.falls_past_six_months !== undefined ? (
        <DetailRow term="Falls, past 6 months">{assessment.falls_past_six_months}</DetailRow>
      ) : null}
      {assessment.weight_bearing_status ? (
        <DetailRow term="Weight-bearing">{assessment.weight_bearing_status}</DetailRow>
      ) : null}
      {notes.map(([field, label]) =>
        assessment[field] ? (
          <DetailRow key={field} term={label}>
            <span className="whitespace-pre-line">{assessment[field]}</span>
          </DetailRow>
        ) : null,
      )}
    </dl>
  );
}

function OpenAssessments({ patientId }: { patientId: number }) {
  const [page, setPage] = useState(1);
  const [recording, setRecording] = useState(false);
  const query = useAssessments(patientId, page);

  return (
    <RecordSection
      id="assessments"
      title="Assessments"
      description="Newest first. Caregivers see the newest one."
      actions={
        query.data ? (
          <Button variant="secondary" size="sm" onClick={() => setRecording(true)}>
            <Plus aria-hidden />
            Record assessment
          </Button>
        ) : null
      }
    >
      {query.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : query.isError ? (
        <Notice
          tone="critical"
          role="alert"
          title="Could not load assessments"
          action={
            <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        >
          {describeError(query.error)}
        </Notice>
      ) : query.data.data.length === 0 ? (
        <p className="text-sm text-ink-muted">No assessments recorded.</p>
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-line">
            {query.data.data.map((assessment, index) => (
              <li key={assessment.id} className="py-3 first:pt-0">
                <details open={page === 1 && index === 0}>
                  <summary className="cursor-pointer text-sm">
                    <span className="tabular font-semibold text-ink">
                      {formatCalendarDate(assessment.assessed_on)}
                    </span>
                    {assessment.recorded_by ? (
                      <span className="text-ink-muted">, by {assessment.recorded_by.name}</span>
                    ) : null}
                  </summary>
                  <AssessmentDetails assessment={assessment} />
                </details>
              </li>
            ))}
          </ul>
          {query.data.meta.last_page > 1 ? (
            <Pagination
              page={query.data.meta.current_page}
              lastPage={query.data.meta.last_page}
              perPage={query.data.meta.per_page}
              total={query.data.meta.total}
              noun="assessments"
              onPageChange={setPage}
            />
          ) : null}
        </>
      )}
      {recording ? (
        <RecordAssessmentDialog patientId={patientId} onClose={() => setRecording(false)} />
      ) : null}
    </RecordSection>
  );
}

/** Loaded only on request: each assessment read is logged as viewed (DIS-5). */
export function AssessmentsPanel({ patientId }: { patientId: number }) {
  const [shown, setShown] = useState(false);
  if (shown) return <OpenAssessments patientId={patientId} />;
  return (
    <RecordSection
      id="assessments"
      title="Assessments"
      actions={
        <Button variant="secondary" size="sm" onClick={() => setShown(true)}>
          Show assessments
        </Button>
      }
    >
      {null}
    </RecordSection>
  );
}
