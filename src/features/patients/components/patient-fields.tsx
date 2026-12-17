import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { Field, Input, Select, StatusPill, statusIcons, Textarea } from '@/design-system';
import { ukToday } from '@/lib/format/dates';
import type { Patient, PatientInput } from '../types';

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .transform((value) => value || null);

const PHONE = /^\+?[0-9 ()-]{7,}$/;
const PHONE_MESSAGE = 'Enter a phone number using digits, like 0113 496 0000 or +44 113 496 0000.';

/** "English, Yoruba" → ["English", "Yoruba"], without blanks or repeats. */
const languages = z
  .string()
  .transform((value) => [
    ...new Set(
      value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ])
  .refine((items) => items.length <= 10, 'List 10 languages or fewer.')
  .refine((items) => items.every((item) => item.length <= 50), 'Separate languages with commas.');

/** The API's rules (StorePatientRequest). Only name and date of birth are required (PT-1). */
export const patientSchema = z.object({
  full_legal_name: z
    .string()
    .trim()
    .min(1, 'Enter the patient’s full legal name.')
    .max(255, 'Use 255 characters or fewer.'),
  preferred_name: optional(255),
  date_of_birth: z
    .string()
    .min(1, 'Enter the date of birth.')
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a real date, for example 4 July 1941.')
    .refine((value) => value <= ukToday(), 'The date of birth cannot be in the future.'),
  gender: optional(50),
  phone: optional(30).refine((value) => value === null || PHONE.test(value), PHONE_MESSAGE),
  email: optional(255).refine(
    (value) => value === null || z.email().safeParse(value).success,
    'Enter an email address, like name@example.com.',
  ),
  preferred_languages: languages,
  marital_status: optional(100),
  living_arrangement: optional(100),
  has_pets: z.enum(['', 'yes', 'no']).transform((value) => (value ? value === 'yes' : null)),
  address_line_1: optional(255),
  address_line_2: optional(255),
  city: optional(100),
  county: optional(100),
  postcode: optional(10),
  access_notes: optional(2000),
  preferred_hospital_name: optional(255),
  preferred_hospital_phone: optional(30).refine(
    (value) => value === null || PHONE.test(value),
    PHONE_MESSAGE,
  ),
  code_status: optional(255),
  advance_directive_location: optional(2000),
});

export type PatientFormValues = z.input<typeof patientSchema>;

export const patientFields = [
  'full_legal_name',
  'preferred_name',
  'date_of_birth',
  'gender',
  'phone',
  'email',
  'preferred_languages',
  'marital_status',
  'living_arrangement',
  'has_pets',
  'address_line_1',
  'address_line_2',
  'city',
  'county',
  'postcode',
  'access_notes',
  'preferred_hospital_name',
  'preferred_hospital_phone',
  'code_status',
  'advance_directive_location',
] as const;

export const emptyPatientForm: PatientFormValues = {
  full_legal_name: '',
  preferred_name: '',
  date_of_birth: '',
  gender: '',
  phone: '',
  email: '',
  preferred_languages: '',
  marital_status: '',
  living_arrangement: '',
  has_pets: '',
  address_line_1: '',
  address_line_2: '',
  city: '',
  county: '',
  postcode: '',
  access_notes: '',
  preferred_hospital_name: '',
  preferred_hospital_phone: '',
  code_status: '',
  advance_directive_location: '',
};

export const patientToForm = (patient: Patient): PatientFormValues => ({
  full_legal_name: patient.full_legal_name,
  preferred_name: patient.preferred_name ?? '',
  date_of_birth: patient.date_of_birth,
  gender: patient.gender ?? '',
  phone: patient.phone ?? '',
  email: patient.email ?? '',
  preferred_languages: patient.preferred_languages.join(', '),
  marital_status: patient.marital_status ?? '',
  living_arrangement: patient.living_arrangement ?? '',
  has_pets: patient.has_pets === null ? '' : patient.has_pets ? 'yes' : 'no',
  address_line_1: patient.address_line_1 ?? '',
  address_line_2: patient.address_line_2 ?? '',
  city: patient.city ?? '',
  county: patient.county ?? '',
  postcode: patient.postcode ?? '',
  access_notes: patient.access_notes ?? '',
  preferred_hospital_name: patient.preferred_hospital_name ?? '',
  preferred_hospital_phone: patient.preferred_hospital_phone ?? '',
  code_status: patient.code_status ?? '',
  advance_directive_location: patient.advance_directive_location ?? '',
});

/** Only the fields that differ from the record, so the history names only real changes. */
export function patientChanges(values: PatientInput, patient: Patient): Partial<PatientInput> {
  return Object.fromEntries(
    patientFields
      .filter((field) => JSON.stringify(values[field]) !== JSON.stringify(patient[field] ?? null))
      .map((field) => [field, values[field]]),
  );
}

type PatientForm = UseFormReturn<PatientFormValues, unknown, PatientInput>;

function FieldGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-5">
      <legend className="mb-4 text-base font-semibold text-ink">{title}</legend>
      {children}
    </fieldset>
  );
}

/**
 * Registration asks for identity, contact details and address. Editing a record (`full`) adds
 * the rest, which is usually learned later.
 */
export function PatientFields({ form, full = false }: { form: PatientForm; full?: boolean }) {
  const { errors } = form.formState;
  return (
    <>
      <FieldGroup title="Identity">
        <Field
          label="Full legal name"
          required
          hint="As on official documents."
          error={errors.full_legal_name?.message}
        >
          <Input autoComplete="off" {...form.register('full_legal_name')} />
        </Field>
        <Field
          label="Preferred name"
          hint="What they like to be called, if different."
          error={errors.preferred_name?.message}
        >
          <Input autoComplete="off" className="max-w-sm" {...form.register('preferred_name')} />
        </Field>
        <Field label="Date of birth" required error={errors.date_of_birth?.message}>
          <Input
            type="date"
            max={ukToday()}
            className="max-w-48 tabular"
            {...form.register('date_of_birth')}
          />
        </Field>
        <Field label="Gender" hint="In the patient’s own words." error={errors.gender?.message}>
          <Input autoComplete="off" className="max-w-sm" {...form.register('gender')} />
        </Field>
      </FieldGroup>
      <FieldGroup title="Contact">
        <Field label="Phone" error={errors.phone?.message}>
          <Input type="tel" autoComplete="off" className="max-w-64" {...form.register('phone')} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="off" spellCheck={false} {...form.register('email')} />
        </Field>
      </FieldGroup>
      <FieldGroup title="Address">
        <Field label="Address line 1" error={errors.address_line_1?.message}>
          <Input autoComplete="off" {...form.register('address_line_1')} />
        </Field>
        <Field label="Address line 2" error={errors.address_line_2?.message}>
          <Input autoComplete="off" {...form.register('address_line_2')} />
        </Field>
        <Field label="Town or city" error={errors.city?.message}>
          <Input autoComplete="off" className="max-w-sm" {...form.register('city')} />
        </Field>
        <Field label="County" error={errors.county?.message}>
          <Input autoComplete="off" className="max-w-sm" {...form.register('county')} />
        </Field>
        <Field label="Postcode" error={errors.postcode?.message}>
          <Input autoComplete="off" className="max-w-48" {...form.register('postcode')} />
        </Field>
        <Field
          label="Access notes"
          hint="How to get in: gate or key safe codes, parking, landmarks."
          error={errors.access_notes?.message}
        >
          <Textarea {...form.register('access_notes')} />
        </Field>
      </FieldGroup>
      {full ? (
        <>
          <FieldGroup title="About the patient">
            <Field
              label="Preferred languages"
              hint="Separate with commas, for example English, Yoruba."
              error={errors.preferred_languages?.message}
            >
              <Input autoComplete="off" {...form.register('preferred_languages')} />
            </Field>
            <Field label="Marital status" error={errors.marital_status?.message}>
              <Input autoComplete="off" className="max-w-sm" {...form.register('marital_status')} />
            </Field>
            <Field label="Living arrangement" error={errors.living_arrangement?.message}>
              <Input autoComplete="off" {...form.register('living_arrangement')} />
            </Field>
            <Field label="Pets in the home" error={errors.has_pets?.message}>
              <Select className="max-w-48" {...form.register('has_pets')}>
                <option value="">Not recorded</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </Select>
            </Field>
          </FieldGroup>
          <FieldGroup title="Hospital and advance directive">
            <Field label="Preferred hospital" error={errors.preferred_hospital_name?.message}>
              <Input autoComplete="off" {...form.register('preferred_hospital_name')} />
            </Field>
            <Field label="Hospital phone" error={errors.preferred_hospital_phone?.message}>
              <Input
                type="tel"
                autoComplete="off"
                className="max-w-64"
                {...form.register('preferred_hospital_phone')}
              />
            </Field>
            <Field label="Code status" error={errors.code_status?.message}>
              <Input autoComplete="off" {...form.register('code_status')} />
            </Field>
            <Field
              label="Where the advance directive is kept"
              hint="Where in the home the documents can be found."
              error={errors.advance_directive_location?.message}
            >
              <Textarea {...form.register('advance_directive_location')} />
            </Field>
          </FieldGroup>
        </>
      ) : null}
    </>
  );
}

export function PatientStatus({ status }: { status: Patient['status'] }) {
  return status === 'active' ? (
    <StatusPill tone="positive" icon={statusIcons.active}>
      Active
    </StatusPill>
  ) : (
    <StatusPill tone="neutral" icon={statusIcons.inactive}>
      Deactivated
    </StatusPill>
  );
}
