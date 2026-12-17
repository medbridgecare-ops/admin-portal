import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { FieldValues, Path, Resolver, UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import {
  Button,
  Checkbox,
  ConfirmDialog,
  Field,
  Input,
  Notice,
  Select,
  Skeleton,
  StatusPill,
  statusIcons,
  Textarea,
  toast,
} from '@/design-system';
import { describeError } from '@/lib/api';
import { RecordSection } from '@/lib/ui/record';
import { contacts, diagnoses, professionals } from '../api';
import {
  DIAGNOSIS_TYPE_LABELS,
  PROFESSIONAL_TYPE_LABELS,
  type Contact,
  type ContactInput,
  type Diagnosis,
  type DiagnosisInput,
  type Professional,
  type ProfessionalInput,
} from '../types';
import { RecordEditor, required, RowActions } from './record-editor';

type ListApi<T, I> = {
  useList: (patientId: number) => {
    data?: T[];
    error: unknown;
    isPending: boolean;
    isError: boolean;
    refetch: () => unknown;
  };
  useSave: (patientId: number) => {
    isPending: boolean;
    mutateAsync: (args: { id?: number; input: Partial<I> }) => Promise<T>;
  };
  useRemove: (patientId: number) => {
    isPending: boolean;
    mutate: (
      id: number,
      options: {
        onSuccess: () => void;
        onError: (error: unknown) => void;
        onSettled: () => void;
      },
    ) => void;
  };
};

interface PanelProps<T extends { id: number }, I, F extends FieldValues> {
  patientId: number;
  id: string;
  title: string;
  /** Lower case, singular: "contact". */
  noun: string;
  /** Lower case, plural: "contacts". */
  plural: string;
  records: ListApi<T, I>;
  schema: z.ZodType<I, F>;
  fields: readonly Path<F>[];
  blank: F;
  toForm: (item: T) => F;
  name: (item: T) => string;
  row: (item: T) => ReactNode;
  form: (form: UseFormReturn<F>) => ReactNode;
}

const sentence = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

function OpenPanel<T extends { id: number }, I, F extends FieldValues>({
  patientId,
  id,
  title,
  noun,
  plural,
  records,
  schema,
  fields,
  blank,
  toForm,
  name,
  row,
  form,
}: PanelProps<T, I, F>) {
  const list = records.useList(patientId);
  const save = records.useSave(patientId);
  const remove = records.useRemove(patientId);
  const [editing, setEditing] = useState<T | 'new' | null>(null);
  const [removing, setRemoving] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = editing && editing !== 'new' ? editing : null;

  return (
    <RecordSection
      id={id}
      title={title}
      actions={
        list.data ? (
          <Button variant="secondary" size="sm" onClick={() => setEditing('new')}>
            <Plus aria-hidden />
            Add {noun}
          </Button>
        ) : null
      }
    >
      {error ? (
        <Notice tone="critical" role="alert">
          {error}
        </Notice>
      ) : null}
      {list.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : list.isError || !list.data ? (
        <Notice
          tone="critical"
          role="alert"
          title={`Could not load ${plural}`}
          action={
            <Button variant="secondary" size="sm" onClick={() => void list.refetch()}>
              Try again
            </Button>
          }
        >
          {describeError(list.error)}
        </Notice>
      ) : list.data.length === 0 ? (
        <p className="text-sm text-ink-muted">No {plural} recorded.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {list.data.map((item) => (
            <li key={item.id} className="flex flex-wrap items-start gap-3 py-3 first:pt-0">
              <div className="flex min-w-0 flex-1 flex-col gap-1 [overflow-wrap:anywhere]">
                {row(item)}
              </div>
              <RowActions
                label={name(item)}
                onEdit={() => setEditing(item)}
                onRemove={() => setRemoving(item)}
              />
            </li>
          ))}
        </ul>
      )}

      <RecordEditor<F>
        key={current?.id ?? 'new'}
        title={current ? `Edit ${noun}: ${name(current)}` : `Add ${noun}`}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        initial={current ? toForm(current) : null}
        blank={blank}
        resolver={zodResolver(schema as never) as unknown as Resolver<F>}
        fields={fields}
        submitLabel={current ? `Save ${noun}` : `Add ${noun}`}
        pending={save.isPending}
        save={(changes) => save.mutateAsync({ id: current?.id, input: changes as Partial<I> })}
        savedMessage={`${sentence(noun)} ${current ? 'saved' : 'added'}`}
      >
        {form}
      </RecordEditor>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing ? name(removing) : `this ${noun}`} from ${plural}?`}
        confirmLabel={`Remove ${noun}`}
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => {
          if (!removing) return;
          setError(null);
          remove.mutate(removing.id, {
            onSuccess: () => toast.success(`${sentence(noun)} removed`),
            onError: (failure) => setError(describeError(failure)),
            onSettled: () => setRemoving(null),
          });
        }}
      >
        <p>It stops appearing on the patient record.</p>
        <p>The record history keeps a note that it was removed, by whom and when.</p>
      </ConfirmDialog>
    </RecordSection>
  );
}

/** Loaded only on request: each record read is logged as viewed (DIS-5). */
function OnRequestPanel<T extends { id: number }, I, F extends FieldValues>(
  props: PanelProps<T, I, F>,
) {
  const [shown, setShown] = useState(false);
  if (shown) return <OpenPanel {...props} />;
  return (
    <RecordSection
      id={props.id}
      title={props.title}
      actions={
        <Button variant="secondary" size="sm" onClick={() => setShown(true)}>
          Show {props.plural}
        </Button>
      }
    >
      {null}
    </RecordSection>
  );
}

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .transform((value) => value || null);

const PHONE = /^\+?[0-9 ()-]{7,}$/;
const PHONE_MESSAGE = 'Enter a phone number using digits, like 0113 496 0000 or +44 113 496 0000.';
const phone = z
  .string()
  .trim()
  .min(1, 'Enter a phone number.')
  .max(30, 'Use 30 characters or fewer.')
  .regex(PHONE, PHONE_MESSAGE);

/* ---------- Contacts ---------- */

const contactSchema = z.object({
  full_name: required('Enter the contact’s name.'),
  relationship: z
    .string()
    .trim()
    .min(1, 'Enter how they are related to the patient.')
    .max(100, 'Use 100 characters or fewer.'),
  phone,
  alternative_phone: optional(30).refine(
    (value) => value === null || PHONE.test(value),
    PHONE_MESSAGE,
  ),
  email: optional(255).refine(
    (value) => value === null || z.email().safeParse(value).success,
    'Enter an email address, like name@example.com.',
  ),
  address: optional(500),
  is_decision_maker: z.boolean(),
  is_family_update_recipient: z.boolean(),
  is_billing_contact: z.boolean(),
  emergency_priority: z.string().transform((value) => (value ? Number(value) : null)),
});
type ContactForm = z.input<typeof contactSchema>;

const contactRoles = [
  ['is_decision_maker', 'Primary decision maker'],
  ['is_family_update_recipient', 'Receives family updates'],
  ['is_billing_contact', 'Billing contact'],
] as const;

export function ContactsPanel({ patientId }: { patientId: number }) {
  return (
    <OnRequestPanel<Contact, ContactInput, ContactForm>
      patientId={patientId}
      id="contacts"
      title="Contacts"
      noun="contact"
      plural="contacts"
      records={contacts}
      schema={contactSchema}
      fields={[
        'full_name',
        'relationship',
        'phone',
        'alternative_phone',
        'email',
        'address',
        'is_decision_maker',
        'is_family_update_recipient',
        'is_billing_contact',
        'emergency_priority',
      ]}
      blank={{
        full_name: '',
        relationship: '',
        phone: '',
        alternative_phone: '',
        email: '',
        address: '',
        is_decision_maker: false,
        is_family_update_recipient: false,
        is_billing_contact: false,
        emergency_priority: '',
      }}
      toForm={(contact) => ({
        full_name: contact.full_name,
        relationship: contact.relationship,
        phone: contact.phone,
        alternative_phone: contact.alternative_phone ?? '',
        email: contact.email ?? '',
        address: contact.address ?? '',
        is_decision_maker: contact.is_decision_maker,
        is_family_update_recipient: contact.is_family_update_recipient,
        is_billing_contact: contact.is_billing_contact,
        emergency_priority: contact.emergency_priority?.toString() ?? '',
      })}
      name={(contact) => contact.full_name}
      row={(contact) => (
        <>
          <p className="text-sm">
            <span className="font-semibold text-ink">{contact.full_name}</span>{' '}
            <span className="text-ink-muted">({contact.relationship})</span>
          </p>
          {contact.emergency_priority !== null || contactRoles.some(([key]) => contact[key]) ? (
            <div className="flex flex-wrap gap-2">
              {contact.emergency_priority !== null ? (
                <StatusPill tone="caution" icon={statusIcons.info}>
                  {`Emergency contact ${contact.emergency_priority}`}
                </StatusPill>
              ) : null}
              {contactRoles
                .filter(([key]) => contact[key])
                .map(([key, label]) => (
                  <StatusPill key={key} tone="neutral" icon={statusIcons.info}>
                    {label}
                  </StatusPill>
                ))}
            </div>
          ) : null}
          <p className="tabular text-sm text-ink">
            {contact.phone}
            {contact.alternative_phone ? ` or ${contact.alternative_phone}` : ''}
          </p>
          {contact.email ? <p className="text-sm text-ink-muted">{contact.email}</p> : null}
          {contact.address ? <p className="text-sm text-ink-muted">{contact.address}</p> : null}
        </>
      )}
      form={(form) => {
        const { errors } = form.formState;
        return (
          <>
            <Field label="Name" required error={errors.full_name?.message}>
              <Input autoComplete="off" {...form.register('full_name')} />
            </Field>
            <Field
              label="Relationship to the patient"
              required
              hint="For example daughter, neighbour or solicitor."
              error={errors.relationship?.message}
            >
              <Input autoComplete="off" className="max-w-sm" {...form.register('relationship')} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Phone" required error={errors.phone?.message}>
                <Input type="tel" autoComplete="off" {...form.register('phone')} />
              </Field>
              <Field label="Other phone" error={errors.alternative_phone?.message}>
                <Input type="tel" autoComplete="off" {...form.register('alternative_phone')} />
              </Field>
            </div>
            <Field label="Email" error={errors.email?.message}>
              <Input
                type="email"
                autoComplete="off"
                spellCheck={false}
                {...form.register('email')}
              />
            </Field>
            <Field label="Address" error={errors.address?.message}>
              <Textarea rows={3} {...form.register('address')} />
            </Field>
            <Field
              label="Emergency contact order"
              hint="1 is called first. No two contacts can share a number."
              error={errors.emergency_priority?.message}
            >
              <Select className="max-w-64" {...form.register('emergency_priority')}>
                <option value="">Not an emergency contact</option>
                {Array.from({ length: 10 }, (_, index) => String(index + 1)).map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </Select>
            </Field>
            <fieldset className="flex flex-col items-start gap-3">
              <legend className="mb-3 text-sm font-semibold text-ink">Roles</legend>
              {contactRoles.map(([key, label]) => (
                <div key={key} className="flex flex-col gap-1">
                  <Checkbox label={label} {...form.register(key)} />
                  {errors[key]?.message ? (
                    <p className="text-xs font-semibold text-critical">{errors[key].message}</p>
                  ) : null}
                </div>
              ))}
            </fieldset>
          </>
        );
      }}
    />
  );
}

/* ---------- Diagnoses ---------- */

const diagnosisSchema = z.object({
  condition: required('Enter the condition.'),
  type: z.enum(['primary', 'secondary'], 'Choose primary or secondary.'),
});
type DiagnosisForm = { condition: string; type: DiagnosisInput['type'] | '' };

export function DiagnosesPanel({ patientId }: { patientId: number }) {
  return (
    <OnRequestPanel<Diagnosis, DiagnosisInput, DiagnosisForm>
      patientId={patientId}
      id="diagnoses"
      title="Diagnoses"
      noun="diagnosis"
      plural="diagnoses"
      records={diagnoses}
      schema={diagnosisSchema as unknown as z.ZodType<DiagnosisInput, DiagnosisForm>}
      fields={['condition', 'type']}
      blank={{ condition: '', type: '' }}
      toForm={({ condition, type }) => ({ condition, type })}
      name={(diagnosis) => diagnosis.condition}
      row={(diagnosis) => (
        <p className="text-sm">
          <span className="font-semibold text-ink">{diagnosis.condition}</span>{' '}
          <span className="text-ink-muted">
            ({DIAGNOSIS_TYPE_LABELS[diagnosis.type].toLowerCase()})
          </span>
        </p>
      )}
      form={(form) => (
        <>
          <Field label="Condition" required error={form.formState.errors.condition?.message}>
            <Input autoComplete="off" {...form.register('condition')} />
          </Field>
          <Field label="Type" required error={form.formState.errors.type?.message}>
            <Select className="max-w-64" {...form.register('type')}>
              <option value="" disabled>
                Choose a type
              </option>
              {Object.entries(DIAGNOSIS_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        </>
      )}
    />
  );
}

/* ---------- Healthcare professionals ---------- */

const professionalSchema = z.object({
  type: z.enum(['gp', 'specialist'], 'Choose GP or specialist.'),
  full_name: required('Enter their name.'),
  speciality: optional(255),
  organisation: optional(255),
  phone,
});
type ProfessionalForm = {
  type: ProfessionalInput['type'] | '';
  full_name: string;
  speciality: string;
  organisation: string;
  phone: string;
};

export function ProfessionalsPanel({ patientId }: { patientId: number }) {
  return (
    <OnRequestPanel<Professional, ProfessionalInput, ProfessionalForm>
      patientId={patientId}
      id="professionals"
      title="Healthcare professionals"
      noun="healthcare professional"
      plural="healthcare professionals"
      records={professionals}
      schema={professionalSchema as unknown as z.ZodType<ProfessionalInput, ProfessionalForm>}
      fields={['type', 'full_name', 'speciality', 'organisation', 'phone']}
      blank={{ type: '', full_name: '', speciality: '', organisation: '', phone: '' }}
      toForm={(person) => ({
        type: person.type,
        full_name: person.full_name,
        speciality: person.speciality ?? '',
        organisation: person.organisation ?? '',
        phone: person.phone,
      })}
      name={(person) => person.full_name}
      row={(person) => (
        <>
          <p className="text-sm">
            <span className="font-semibold text-ink">{person.full_name}</span>{' '}
            <span className="text-ink-muted">
              ({person.speciality || PROFESSIONAL_TYPE_LABELS[person.type]})
            </span>
          </p>
          {person.organisation ? (
            <p className="text-sm text-ink-muted">{person.organisation}</p>
          ) : null}
          <p className="tabular text-sm text-ink">{person.phone}</p>
        </>
      )}
      form={(form) => {
        const { errors } = form.formState;
        return (
          <>
            <Field label="Type" required error={errors.type?.message}>
              <Select className="max-w-64" {...form.register('type')}>
                <option value="" disabled>
                  Choose a type
                </option>
                {Object.entries(PROFESSIONAL_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Name" required error={errors.full_name?.message}>
              <Input autoComplete="off" {...form.register('full_name')} />
            </Field>
            <Field
              label="Speciality"
              hint="For example cardiology."
              error={errors.speciality?.message}
            >
              <Input autoComplete="off" {...form.register('speciality')} />
            </Field>
            <Field label="Practice or organisation" error={errors.organisation?.message}>
              <Input autoComplete="off" {...form.register('organisation')} />
            </Field>
            <Field label="Phone" required error={errors.phone?.message}>
              <Input
                type="tel"
                autoComplete="off"
                className="max-w-64"
                {...form.register('phone')}
              />
            </Field>
          </>
        );
      }}
    />
  );
}
