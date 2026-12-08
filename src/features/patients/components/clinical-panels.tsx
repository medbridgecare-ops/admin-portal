import { zodResolver } from '@hookform/resolvers/zod';
import { OctagonAlert, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useForm, type FieldValues, type Path, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import {
  Button,
  ConfirmDialog,
  Dialog,
  Field,
  Input,
  Notice,
  Select,
  StatusPill,
  statusIcons,
  toast,
  type Tone,
} from '@/design-system';
import { describeError } from '@/lib/api';
import { formErrorFrom } from '@/lib/api/form-errors';
import { RecordSection } from '@/lib/ui/record';
import { useRemoveAllergy, useRemoveMedication, useSaveAllergy, useSaveMedication } from '../api';
import {
  ALLERGY_CATEGORY_LABELS,
  SUPPORT_LEVEL_LABELS,
  type Allergy,
  type AllergyInput,
  type Medication,
  type MedicationInput,
  type SupportLevel,
} from '../types';

/* ---------- Shared: an add/edit dialog that sends only changed fields ---------- */

function changedFields<T extends object>(values: T, initial: T | null): Partial<T> {
  if (!initial) return values;
  return Object.fromEntries(
    Object.entries(values).filter(([key, value]) => initial[key as keyof T] !== value),
  ) as Partial<T>;
}

interface EditorProps<T extends FieldValues> {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: T | null;
  blank: T;
  resolver: Resolver<T>;
  fields: readonly Path<T>[];
  submitLabel: string;
  pending: boolean;
  save: (changes: Partial<T>) => Promise<unknown>;
  savedMessage: string;
  children: (form: ReturnType<typeof useForm<T>>) => ReactNode;
}

function RecordEditor<T extends FieldValues>({
  title,
  open,
  onOpenChange,
  initial,
  blank,
  resolver,
  fields,
  submitLabel,
  pending,
  save,
  savedMessage,
  children,
}: EditorProps<T>) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<T>({ resolver, values: initial ?? blank });

  const close = () => {
    setFormError(null);
    form.reset(initial ?? blank);
    onOpenChange(false);
  };

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    const changes = changedFields(values, initial);
    if (Object.keys(changes).length === 0) return close();
    try {
      await save(changes);
      toast.success(savedMessage);
      close();
    } catch (error) {
      setFormError(formErrorFrom(error, form.setError, fields));
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (next) onOpenChange(true);
        else close();
      }}
      title={title}
      footer={
        <>
          <Button variant="secondary" disabled={pending} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form="record-editor" pending={pending}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id="record-editor" noValidate onSubmit={submit} className="flex flex-col gap-5">
        {formError ? (
          <Notice tone="critical" role="alert" title="Nothing was saved">
            {formError}
          </Notice>
        ) : null}
        {children(form)}
      </form>
    </Dialog>
  );
}

function RowActions({
  label,
  onEdit,
  onRemove,
}: {
  label: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex shrink-0 gap-1">
      <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${label}`}>
        <Pencil aria-hidden />
        Edit
      </Button>
      <Button variant="ghost" size="sm" onClick={onRemove} aria-label={`Remove ${label}`}>
        <Trash2 aria-hidden />
        Remove
      </Button>
    </div>
  );
}

const required = (message: string) =>
  z.string().trim().min(1, message).max(255, 'Use 255 characters or fewer.');

/* ---------- Allergies ---------- */

const allergySchema = z.object({
  substance: required('Enter what the patient is allergic to.'),
  category: z.enum(['medication', 'food', 'environmental'], 'Choose a category.'),
  reaction: z
    .string()
    .trim()
    .max(255, 'Use 255 characters or fewer.')
    .transform((value) => value || null),
});
type AllergyForm = { substance: string; category: AllergyInput['category'] | ''; reaction: string };

const allergyToForm = (allergy: Allergy): AllergyForm => ({
  substance: allergy.substance,
  category: allergy.category,
  reaction: allergy.reaction ?? '',
});

export function AllergiesPanel({
  patientId,
  allergies,
}: {
  patientId: number;
  allergies: Allergy[];
}) {
  const save = useSaveAllergy(patientId);
  const remove = useRemoveAllergy(patientId);
  const [editing, setEditing] = useState<Allergy | 'new' | null>(null);
  const [removing, setRemoving] = useState<Allergy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = editing && editing !== 'new' ? editing : null;

  return (
    <RecordSection
      id="allergies"
      title="Allergies"
      description="Shown first wherever medication is shown, here and in the caregiver app."
      className="border-l-4 border-l-critical"
      actions={
        <Button variant="secondary" size="sm" onClick={() => setEditing('new')}>
          <Plus aria-hidden />
          Add allergy
        </Button>
      }
    >
      {error ? (
        <Notice tone="critical" role="alert">
          {error}
        </Notice>
      ) : null}
      {allergies.length === 0 ? (
        <Notice tone="caution" title="No allergies recorded">
          This does not mean the patient has none. Check with the patient, their family or their GP,
          and record any allergies here.
        </Notice>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-control border border-critical/30 bg-critical-soft/50">
          {allergies.map((allergy) => (
            <li key={allergy.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
              <OctagonAlert
                aria-hidden
                className="mt-0.5 size-[1.125rem] shrink-0 text-critical-strong"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-sm">
                  <span className="font-semibold text-ink">{allergy.substance}</span>{' '}
                  <span className="text-ink-muted">
                    ({ALLERGY_CATEGORY_LABELS[allergy.category].toLowerCase()})
                  </span>
                </p>
                <p className="text-sm text-ink">
                  {allergy.reaction ? (
                    <>Reaction: {allergy.reaction}</>
                  ) : (
                    <span className="text-ink-muted">Reaction not recorded</span>
                  )}
                </p>
              </div>
              <RowActions
                label={allergy.substance}
                onEdit={() => setEditing(allergy)}
                onRemove={() => setRemoving(allergy)}
              />
            </li>
          ))}
        </ul>
      )}

      <RecordEditor<AllergyForm>
        key={current?.id ?? 'new'}
        title={current ? `Edit allergy: ${current.substance}` : 'Add allergy'}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        initial={current ? allergyToForm(current) : null}
        blank={{ substance: '', category: '', reaction: '' }}
        resolver={zodResolver(allergySchema) as unknown as Resolver<AllergyForm>}
        fields={['substance', 'category', 'reaction']}
        submitLabel={current ? 'Save allergy' : 'Add allergy'}
        pending={save.isPending}
        save={(changes) =>
          save.mutateAsync({ id: current?.id, input: changes as Partial<AllergyInput> })
        }
        savedMessage={current ? 'Allergy saved' : 'Allergy added'}
      >
        {(form) => (
          <>
            <Field label="Substance" required error={form.formState.errors.substance?.message}>
              <Input autoComplete="off" {...form.register('substance')} />
            </Field>
            <Field label="Category" required error={form.formState.errors.category?.message}>
              <Select className="max-w-64" {...form.register('category')}>
                <option value="" disabled>
                  Choose a category
                </option>
                {Object.entries(ALLERGY_CATEGORY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Reaction"
              hint="What happens, for example rash and swelling."
              error={form.formState.errors.reaction?.message}
            >
              <Input autoComplete="off" {...form.register('reaction')} />
            </Field>
          </>
        )}
      </RecordEditor>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing?.substance ?? 'this allergy'} from allergies?`}
        confirmLabel="Remove allergy"
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => {
          if (!removing) return;
          setError(null);
          remove.mutate(removing.id, {
            onSuccess: () => toast.success('Allergy removed'),
            onError: (failure) => setError(describeError(failure)),
            onSettled: () => setRemoving(null),
          });
        }}
      >
        <p>It stops appearing on the patient record and in the caregiver app.</p>
        <p>The record history keeps a note that it was removed, by whom and when.</p>
      </ConfirmDialog>
    </RecordSection>
  );
}

/* ---------- Prescribed medication ---------- */

const supportTone: Record<SupportLevel, Tone> = {
  self_administers: 'neutral',
  needs_reminders: 'caution',
  needs_assistance: 'info',
};

export function SupportLevelPill({ level }: { level: SupportLevel }) {
  return (
    <StatusPill tone={supportTone[level]} icon={statusIcons.info}>
      {SUPPORT_LEVEL_LABELS[level]}
    </StatusPill>
  );
}

const medicationSchema = z.object({
  name: required('Enter the medication name.'),
  dosage: required('Enter the dose, for example 500 mg.'),
  frequency: required('Enter how often, for example twice a day.'),
  route: required('Enter how it is taken, for example by mouth.'),
  support_level: z.enum(
    ['self_administers', 'needs_reminders', 'needs_assistance'],
    'Choose the support the patient needs.',
  ),
});
type MedicationForm = Omit<MedicationInput, 'support_level'> & {
  support_level: SupportLevel | '';
};

const medicationToForm = ({ name, dosage, frequency, route, support_level }: Medication) => ({
  name,
  dosage,
  frequency,
  route,
  support_level,
});

export function MedicationsPanel({
  patientId,
  medications,
}: {
  patientId: number;
  medications: Medication[];
}) {
  const save = useSaveMedication(patientId);
  const remove = useRemoveMedication(patientId);
  const [editing, setEditing] = useState<Medication | 'new' | null>(null);
  const [removing, setRemoving] = useState<Medication | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = editing && editing !== 'new' ? editing : null;

  return (
    <RecordSection
      id="medications"
      title="Prescribed medication"
      description="What is prescribed, not what was given. Caregivers record doses given separately."
      actions={
        <Button variant="secondary" size="sm" onClick={() => setEditing('new')}>
          <Plus aria-hidden />
          Add medication
        </Button>
      }
    >
      {error ? (
        <Notice tone="critical" role="alert">
          {error}
        </Notice>
      ) : null}
      {medications.length === 0 ? (
        <p className="text-sm text-ink-muted">No prescribed medication recorded.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {medications.map((medication) => (
            <li key={medication.id} className="flex flex-wrap items-start gap-3 py-3 first:pt-0">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{medication.name}</span>
                  <SupportLevelPill level={medication.support_level} />
                </div>
                <p className="text-sm text-ink-muted">
                  {medication.dosage} · {medication.frequency} · {medication.route}
                </p>
              </div>
              <RowActions
                label={medication.name}
                onEdit={() => setEditing(medication)}
                onRemove={() => setRemoving(medication)}
              />
            </li>
          ))}
        </ul>
      )}

      <RecordEditor<MedicationForm>
        key={current?.id ?? 'new'}
        title={current ? `Edit medication: ${current.name}` : 'Add prescribed medication'}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        initial={current ? medicationToForm(current) : null}
        blank={{ name: '', dosage: '', frequency: '', route: '', support_level: '' }}
        resolver={zodResolver(medicationSchema) as unknown as Resolver<MedicationForm>}
        fields={['name', 'dosage', 'frequency', 'route', 'support_level']}
        submitLabel={current ? 'Save medication' : 'Add medication'}
        pending={save.isPending}
        save={(changes) =>
          save.mutateAsync({ id: current?.id, input: changes as Partial<MedicationInput> })
        }
        savedMessage={current ? 'Medication saved' : 'Medication added'}
      >
        {(form) => {
          const { errors } = form.formState;
          return (
            <>
              <Field label="Medication" required error={errors.name?.message}>
                <Input autoComplete="off" {...form.register('name')} />
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Dose" required error={errors.dosage?.message}>
                  <Input autoComplete="off" {...form.register('dosage')} />
                </Field>
                <Field label="How often" required error={errors.frequency?.message}>
                  <Input autoComplete="off" {...form.register('frequency')} />
                </Field>
              </div>
              <Field label="How it is taken" required error={errors.route?.message}>
                <Input autoComplete="off" className="max-w-sm" {...form.register('route')} />
              </Field>
              <Field label="Support needed" required error={errors.support_level?.message}>
                <Select className="max-w-64" {...form.register('support_level')}>
                  <option value="" disabled>
                    Choose the support needed
                  </option>
                  {Object.entries(SUPPORT_LEVEL_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
            </>
          );
        }}
      </RecordEditor>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing?.name ?? 'this medication'} from prescribed medication?`}
        confirmLabel="Remove medication"
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => {
          if (!removing) return;
          setError(null);
          remove.mutate(removing.id, {
            onSuccess: () => toast.success('Medication removed'),
            onError: (failure) => setError(describeError(failure)),
            onSettled: () => setRemoving(null),
          });
        }}
      >
        <p>It stops appearing on the patient record and in the caregiver app.</p>
        <p>The record history keeps a note that it was removed, by whom and when.</p>
      </ConfirmDialog>
    </RecordSection>
  );
}
