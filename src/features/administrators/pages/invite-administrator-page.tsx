import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { Button, Field, Input, Notice, PageHeader, Select, toast } from '@/design-system';
import { formErrorFrom } from '@/lib/api/form-errors';
import { BackLink } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useInviteAdministrator } from '../api';
import { ROLE_LABELS, type InviteInput } from '../types';

/** The API's rules (StoreAdministratorRequest): all three required; email unique. */
const inviteSchema = z.object({
  name: z.string().trim().min(1, 'Enter their full name.').max(255, 'Use 255 characters or fewer.'),
  email: z
    .string()
    .trim()
    .pipe(
      z
        .email('Enter an email address, like name@example.com.')
        .max(255, 'Use 255 characters or fewer.'),
    ),
  role: z.enum(['administrator', 'super_admin'], { error: 'Choose a role.' }),
});

const inviteFields = ['name', 'email', 'role'] as const;

const ROLE_HINTS = {
  administrator: 'Runs day-to-day work: patients, caregivers and the activity log.',
  super_admin: 'Everything an Administrator can do, plus inviting and managing administrators.',
} as const;

export function InviteAdministratorPage() {
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<InviteInput>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { name: '', email: '', role: 'administrator' },
  });
  const invite = useInviteAdministrator();
  const { errors } = form.formState;
  const role = useWatch({ control: form.control, name: 'role' });
  useDocumentTitle('Invite administrator');

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    invite.mutate(values, {
      onSuccess: (admin) => {
        toast.success(`Invitation sent to ${admin.email}`);
        navigate('/administrators', { replace: true });
      },
      onError: (error) => setFormError(formErrorFrom(error, form.setError, inviteFields)),
    });
  });

  return (
    <>
      <PageHeader
        before={<BackLink to="/administrators">Administrators</BackLink>}
        title="Invite administrator"
        description="We email them a link to set their password. They set up an authenticator app the first time they sign in."
      />
      <form noValidate onSubmit={submit} className="flex max-w-xl flex-col gap-5">
        {formError ? (
          <Notice tone="critical" role="alert" title="The invitation was not sent">
            {formError}
          </Notice>
        ) : null}
        <Field label="Full name" required error={errors.name?.message}>
          <Input autoComplete="off" {...form.register('name')} />
        </Field>
        <Field
          label="Email"
          required
          hint="They sign in with this address. It must not already belong to an account."
          error={errors.email?.message}
        >
          <Input type="email" autoComplete="off" spellCheck={false} {...form.register('email')} />
        </Field>
        <Field label="Role" required hint={ROLE_HINTS[role]} error={errors.role?.message}>
          <Select className="max-w-64" {...form.register('role')}>
            <option value="administrator">{ROLE_LABELS.administrator}</option>
            <option value="super_admin">{ROLE_LABELS.super_admin}</option>
          </Select>
        </Field>
        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="submit" pending={invite.isPending}>
            Send invitation
          </Button>
          <Button asChild variant="secondary">
            <Link to="/administrators">Cancel</Link>
          </Button>
        </div>
      </form>
    </>
  );
}
