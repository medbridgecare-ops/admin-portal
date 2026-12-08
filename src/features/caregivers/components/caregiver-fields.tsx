import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { Field, Input } from '@/design-system';
import type { CaregiverInput } from '../types';

/** The API's rules (StoreCaregiverRequest): all three required; phone digits, spaces, + ( ) -. */
export const caregiverSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter the caregiver’s full name.')
    .max(255, 'Use 255 characters or fewer.'),
  email: z
    .string()
    .trim()
    .pipe(
      z
        .email('Enter an email address, like name@example.com.')
        .max(255, 'Use 255 characters or fewer.'),
    ),
  phone: z
    .string()
    .trim()
    .min(1, 'Enter a phone number.')
    .max(30, 'Use 30 characters or fewer.')
    .regex(
      /^\+?[0-9 ()-]{7,}$/,
      'Enter a phone number using digits, like 07700 900123 or +44 7700 900123.',
    ),
});

export const caregiverFields = ['name', 'email', 'phone'] as const;

export function CaregiverFields({
  form,
  emailHint,
}: {
  form: UseFormReturn<CaregiverInput>;
  emailHint: string;
}) {
  const { errors } = form.formState;
  return (
    <>
      <Field label="Full name" required error={errors.name?.message}>
        <Input autoComplete="off" {...form.register('name')} />
      </Field>
      <Field label="Email" required hint={emailHint} error={errors.email?.message}>
        <Input type="email" autoComplete="off" spellCheck={false} {...form.register('email')} />
      </Field>
      <Field label="Mobile phone" required error={errors.phone?.message}>
        <Input type="tel" autoComplete="off" className="max-w-64" {...form.register('phone')} />
      </Field>
    </>
  );
}
