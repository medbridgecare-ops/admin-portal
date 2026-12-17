import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Field, Input, Notice } from '@/design-system';
import { describeError, isApiError } from '@/lib/api';
import { applyServerErrors } from '@/lib/api/form-errors';
import { authApi, type SecondFactorStep } from '../api';
import { FormAlert } from '../components/form-alert';
import { PasswordInput } from '../components/password-input';
import { TextLink } from '../components/text-link';

const schema = z.object({
  email: z.email('Enter an email address, like name@example.com.'),
  password: z.string().min(1, 'Enter your password.'),
});
type Values = z.infer<typeof schema>;

export type PasswordNotice = 'session-ended' | 'sign-in-expired' | 'password-set' | null;

const notices: Record<
  Exclude<PasswordNotice, null>,
  { tone: 'info' | 'positive'; text: string }
> = {
  'session-ended': {
    tone: 'info',
    text: 'Your session has ended, usually after 30 minutes without activity. Sign in again to continue.',
  },
  'sign-in-expired': {
    tone: 'info',
    text: 'The second step must be finished within 10 minutes of entering your password. Enter your password again.',
  },
  'password-set': { tone: 'positive', text: 'Your password is set. Sign in with it now.' },
};

export function PasswordStep({
  notice,
  onPassed,
}: {
  notice: PasswordNotice;
  onPassed: (next: SecondFactorStep) => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  const { errors } = form.formState;

  const login = useMutation({
    meta: { errorToast: false },
    mutationFn: (values: Values) => authApi.login(values.email, values.password),
    onSuccess: (result) => onPassed(result.two_factor),
    onError: (error) => {
      form.resetField('password');
      if (isApiError(error) && error.hasKey('credentials')) {
        setFormError(
          'The email or password is not correct, or the account is not active. Check them and try again.',
        );
        form.setFocus('password');
        return;
      }
      const unmatched = applyServerErrors(error, form.setError, ['email', 'password']);
      setFormError(
        isApiError(error) && error.kind === 'validation' && unmatched.length === 0
          ? null
          : (unmatched[0] ?? describeError(error)),
      );
    },
  });

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    login.mutate(values);
  });

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {notice && !formError ? (
        <Notice tone={notices[notice].tone}>{notices[notice].text}</Notice>
      ) : null}
      <FormAlert title="Sign-in failed" message={formError} />
      <Field label="Email" required error={errors.email?.message}>
        <Input
          type="email"
          autoComplete="username"
          spellCheck={false}

          {...form.register('email')}
        />
      </Field>
      <Field label="Password" required error={errors.password?.message}>
        <PasswordInput autoComplete="current-password" {...form.register('password')} />
      </Field>
      <div className="flex flex-col gap-4 pt-1">
        <Button type="submit" size="lg" pending={login.isPending}>
          Continue
        </Button>
        <TextLink to="/forgot-password">Forgot your password?</TextLink>
      </div>
    </form>
  );
}
