import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { Button, Field, Input, Notice } from '@/design-system';
import { describeError, isApiError } from '@/lib/api';
import { applyServerErrors } from '@/lib/api/form-errors';
import { authApi, PASSWORD_MAX, PASSWORD_MIN } from '../api';
import { AuthLayout } from '../components/auth-layout';
import { FormAlert } from '../components/form-alert';
import { PasswordInput } from '../components/password-input';
import { TextLink } from '../components/text-link';
import type { SignInState } from './sign-in-page';
import { sessionQueryKey } from '../session';

const schema = z
  .object({
    password: z
      .string()
      .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
      .max(PASSWORD_MAX, `Use ${PASSWORD_MAX} characters or fewer.`),
    password_confirmation: z.string().min(1, 'Enter the password again.'),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'The passwords do not match. Enter the same password in both fields.',
  });
type Values = z.infer<typeof schema>;

function BadLink({ incomplete }: { incomplete: boolean }) {
  return (
    <AuthLayout
      title={incomplete ? 'This link is incomplete' : 'This link has expired'}
      description={
        incomplete
          ? 'Part of the link is missing. Open it again from the email, or copy the whole address into the browser.'
          : 'Links to reset a password work for 60 minutes, and invitations for 72 hours. Each link works once.'
      }
    >
      <div className="flex flex-col gap-6">
        <Notice tone="info" title="Get a new link">
          Request a new reset link with your email address. If you were invited and have not signed
          in yet, you can do the same, or ask the Super admin who invited you.
        </Notice>
        <div className="flex flex-col gap-4">
          <Button asChild size="lg" className="self-stretch sm:self-start">
            <Link to="/forgot-password">Request a new link</Link>
          </Button>
          <TextLink to="/sign-in">Back to sign in</TextLink>
        </div>
      </div>
    </AuthLayout>
  );
}

/**
 * Sets a password from an emailed invitation or reset link (`/set-password?token=&email=`).
 * The API ends every session and does not sign in, so this ends at the sign-in page.
 */
export function SetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const email = params.get('email') ?? '';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [expired, setExpired] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', password_confirmation: '' },
  });

  const save = useMutation({
    meta: { errorToast: false },
    mutationFn: (values: Values) => authApi.resetPassword({ token, email, ...values }),
    onSuccess: async () => {
      // Every session has ended on the server, including this browser's if it had one.
      await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
      navigate('/sign-in', {
        replace: true,
        state: { notice: 'password-set' } satisfies SignInState,
      });
    },
    onError: (error) => {
      if (isApiError(error) && error.hasKey('token')) return setExpired(true);
      const unmatched = applyServerErrors(error, form.setError, [
        'password',
        'password_confirmation',
      ]);
      setFormError(
        isApiError(error) && error.kind === 'validation' && unmatched.length === 0
          ? null
          : (unmatched[0] ?? describeError(error)),
      );
    },
  });

  if (!token || !email) return <BadLink incomplete />;
  if (expired) return <BadLink incomplete={false} />;

  return (
    <AuthLayout
      title="Set your password"
      description="Choose the password you will use to sign in to the Medbridge admin portal."
    >
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => {
          setFormError(null);
          save.mutate(values);
        })}
        className="flex flex-col gap-5"
      >
        <FormAlert message={formError} />
        <Field label="Email" hideRequirement hint="The account this link is for.">
          <Input
            type="email"
            value={email}
            readOnly
            autoComplete="username"
            className="bg-sunken text-ink-muted"
          />
        </Field>
        <Field
          label="New password"
          required
          hint={`${PASSWORD_MIN} to ${PASSWORD_MAX} characters. Three or four unrelated words are easy to remember and hard to guess.`}
          error={form.formState.errors.password?.message}
        >
          <PasswordInput autoComplete="new-password" {...form.register('password')} />
        </Field>
        <Field
          label="Confirm new password"
          required
          error={form.formState.errors.password_confirmation?.message}
        >
          <PasswordInput autoComplete="new-password" {...form.register('password_confirmation')} />
        </Field>
        <Button type="submit" size="lg" pending={save.isPending} className="mt-1">
          Set password
        </Button>
      </form>
    </AuthLayout>
  );
}
