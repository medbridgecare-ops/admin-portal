import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Field, Input } from '@/design-system';
import { authApi, normaliseCode, type ChallengeResult } from '../api';
import { CodeInput } from '../components/code-input';
import { FormAlert } from '../components/form-alert';
import { classifySecondFactorError } from './second-factor-errors';

type Mode = 'code' | 'recovery_code';

interface Values {
  value: string;
}

export interface ChallengeStepProps {
  onSignedIn: (result: ChallengeResult) => void;
  onExpired: () => void;
  onNotSetUp: () => void;
}

const copy: Record<Mode, { label: string; hint: string; empty: string; switchTo: string }> = {
  code: {
    label: '6-digit code',
    hint: 'Open your authenticator app and enter the code it shows for Medbridge.',
    empty: 'Enter the 6-digit code from your authenticator app.',
    switchTo: 'Use a recovery code instead',
  },
  recovery_code: {
    label: 'Recovery code',
    hint: 'One of the codes you saved when you set up your authenticator app. Each works once.',
    empty: 'Enter one of your recovery codes.',
    switchTo: 'Use a code from your app instead',
  },
};

export function ChallengeStep({ onSignedIn, onExpired, onNotSetUp }: ChallengeStepProps) {
  const [mode, setMode] = useState<Mode>('code');
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({ defaultValues: { value: '' } });
  const text = copy[mode];

  const challenge = useMutation({
    meta: { errorToast: false },
    mutationFn: ({ mode: sent, value }: { mode: Mode; value: string }) =>
      authApi.challenge(sent === 'code' ? { code: value } : { recovery_code: value }),
    onSuccess: onSignedIn,
    onError: (error, { mode: sent }) => {
      const outcome = classifySecondFactorError(error, sent);
      if (outcome.type === 'expired') return onExpired();
      if (outcome.type === 'wrong-step') return onNotSetUp();
      form.resetField('value');
      if (outcome.type === 'field') {
        form.setError('value', { type: 'server', message: outcome.message }, { shouldFocus: true });
      } else {
        setFormError(outcome.message);
      }
    },
  });

  const submit = form.handleSubmit(({ value }) => {
    setFormError(null);
    const trimmed = mode === 'code' ? normaliseCode(value) : value.trim();
    if (mode === 'code' && !/^\d{6}$/.test(trimmed)) {
      form.setError('value', { type: 'format', message: text.empty }, { shouldFocus: true });
      return;
    }
    if (!trimmed) {
      form.setError('value', { type: 'required', message: text.empty }, { shouldFocus: true });
      return;
    }
    challenge.mutate({ mode, value: trimmed });
  });

  const switchMode = () => {
    setMode((current) => (current === 'code' ? 'recovery_code' : 'code'));
    setFormError(null);
    form.reset({ value: '' });
    // The field keeps its place; focus it so keyboard users carry on typing.
    requestAnimationFrame(() => form.setFocus('value'));
  };

  const field = form.register('value');

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <FormAlert message={formError} />
      <Field
        key={mode}
        label={text.label}
        required
        hint={text.hint}
        error={form.formState.errors.value?.message}
      >
        {mode === 'code' ? (
          <CodeInput {...field} />
        ) : (
          <Input
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            className="max-w-64 font-mono text-base tracking-wider"
            {...field}
          />
        )}
      </Field>
      <div className="flex flex-col gap-4 pt-1">
        <Button type="submit" size="lg" pending={challenge.isPending}>
          Sign in
        </Button>
        <Button type="button" variant="link" onClick={switchMode} className="self-start">
          {text.switchTo}
        </Button>
      </div>
    </form>
  );
}
