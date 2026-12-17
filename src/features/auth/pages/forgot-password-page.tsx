import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Field, Input, Notice } from '@/design-system';
import { describeError, isApiError } from '@/lib/api';
import { applyServerErrors } from '@/lib/api/form-errors';
import { authApi } from '../api';
import { AuthLayout } from '../components/auth-layout';
import { FormAlert } from '../components/form-alert';
import { TextLink } from '../components/text-link';

const schema = z.object({ email: z.email('Enter an email address, like name@example.com.') });
type Values = z.infer<typeof schema>;

/**
 * Asks for a reset link. The answer is the same whether or not the address has an account,
 * so the page never says which (openapi.yaml).
 */
export function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  const send = useMutation({
    meta: { errorToast: false },
    mutationFn: (values: Values) => authApi.forgotPassword(values.email),
    onSuccess: (_, values) => setSentTo(values.email),
    onError: (error) => {
      const unmatched = applyServerErrors(error, form.setError, ['email']);
      setFormError(
        isApiError(error) && error.kind === 'validation' && unmatched.length === 0
          ? null
          : (unmatched[0] ?? describeError(error)),
      );
    },
  });

  if (sentTo) {
    return (
      <AuthLayout title="Check your email">
        <div className="flex flex-col gap-6">
          <Notice tone="positive" title="Request received">
            If <strong className="break-all">{sentTo}</strong> belongs to a Medbridge admin account,
            we have sent it a link to set a new password. The link works for 60 minutes.
          </Notice>
          <p className="text-sm text-ink-muted">
            Nothing arrived after a few minutes? Check your junk folder, then ask a Super admin to
            confirm the address on your account.
          </p>
          <TextLink to="/sign-in">Back to sign in</TextLink>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset your password"
      description="Enter the email address for your admin account and we will send you a link to set a new password."
    >
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => {
          setFormError(null);
          send.mutate(values);
        })}
        className="flex flex-col gap-5"
      >
        <FormAlert message={formError} />
        <Field label="Email" required error={form.formState.errors.email?.message}>
          <Input
            type="email"
            autoComplete="username"
            spellCheck={false}

            {...form.register('email')}
          />
        </Field>
        <div className="flex flex-col gap-4 pt-1">
          <Button type="submit" size="lg" pending={send.isPending}>
            Send reset link
          </Button>
          <TextLink to="/sign-in">Back to sign in</TextLink>
        </div>
      </form>
    </AuthLayout>
  );
}
