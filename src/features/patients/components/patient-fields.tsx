import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { Field, Input, StatusPill, statusIcons } from '@/design-system';
import { ukToday } from '@/lib/format/dates';
import type { Patient, PatientInput } from '../types';

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .transform((value) => value || null);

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
  phone: optional(30).refine(
    (value) => value === null || /^\+?[0-9 ()-]{7,}$/.test(value),
    'Enter a phone number using digits, like 0113 496 0000 or +44 113 496 0000.',
  ),
  email: optional(255).refine(
    (value) => value === null || z.email().safeParse(value).success,
    'Enter an email address, like name@example.com.',
  ),
});

export type PatientFormValues = z.input<typeof patientSchema>;

export const patientFields = [
  'full_legal_name',
  'preferred_name',
  'date_of_birth',
  'gender',
  'phone',
  'email',
] as const;

export const emptyPatientForm: PatientFormValues = {
  full_legal_name: '',
  preferred_name: '',
  date_of_birth: '',
  gender: '',
  phone: '',
  email: '',
};

export const patientToForm = (patient: Patient): PatientFormValues => ({
  full_legal_name: patient.full_legal_name,
  preferred_name: patient.preferred_name ?? '',
  date_of_birth: patient.date_of_birth,
  gender: patient.gender ?? '',
  phone: patient.phone ?? '',
  email: patient.email ?? '',
});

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
 * Grouped so later registration sections (contacts, legal authority, clinical profile; FR-PR-19,
 * waiting on API 1C) can be added as further groups without reshaping the form.
 */
export function PatientFields({ form }: { form: PatientForm }) {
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
