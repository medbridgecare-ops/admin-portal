import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Field, Notice, Skeleton } from '@/design-system';
import { describeError } from '@/lib/api';
import { authApi, normaliseCode, type ConfirmResult } from '../api';
import { CodeInput } from '../components/code-input';
import { FormAlert } from '../components/form-alert';
import { classifySecondFactorError } from './second-factor-errors';

/** Only first sign-ins need a QR code, so its library loads only then (code splitting). */
const QRCodeSVG = lazy(() =>
  import('qrcode.react').then((module) => ({ default: module.QRCodeSVG })),
);

const schema = z.object({
  code: z
    .string()
    .transform(normaliseCode)
    .pipe(z.string().regex(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app.')),
});
type Input = z.input<typeof schema>;
type Output = z.output<typeof schema>;

/** "JBSWY3DPEHPK3PXP" → "JBSW Y3DP EHPK 3PXP": easier to type by hand. */
const groupSecret = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret;

export interface SetupStepProps {
  onConfirmed: (result: ConfirmResult) => void;
  onExpired: () => void;
  onAlreadySetUp: () => void;
}

export function SetupStep({ onConfirmed, onExpired, onAlreadySetUp }: SetupStepProps) {
  const [formError, setFormError] = useState<string | null>(null);

  // Repeating the request returns the same secret (openapi.yaml), so a refetch is harmless.
  // Kept out of the cache once this step closes (gcTime 0).
  const setup = useQuery({
    queryKey: ['sign-in', 'two-factor-setup'],
    queryFn: authApi.setup,
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
  });

  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: { code: '' },
  });

  const confirm = useMutation({
    meta: { errorToast: false },
    mutationFn: (values: Output) => authApi.confirm(values.code),
    onSuccess: onConfirmed,
    onError: (error) => {
      const outcome = classifySecondFactorError(error, 'code');
      if (outcome.type === 'expired') return onExpired();
      if (outcome.type === 'wrong-step') return onAlreadySetUp();
      form.resetField('code');
      if (outcome.type === 'field') {
        form.setError('code', { type: 'server', message: outcome.message }, { shouldFocus: true });
      } else {
        setFormError(outcome.message);
      }
    },
  });

  if (setup.isError) {
    const outcome = classifySecondFactorError(setup.error, 'code');
    if (outcome.type === 'expired') {
      return (
        <Notice
          tone="info"
          title="Your sign-in has expired"
          action={<Button onClick={onExpired}>Enter your password again</Button>}
        >
          The second step must be finished within 10 minutes of entering your password.
        </Notice>
      );
    }
    if (outcome.type === 'wrong-step') {
      return (
        <Notice
          tone="info"
          title="Your authenticator app is already set up"
          action={<Button onClick={onAlreadySetUp}>Enter a code</Button>}
        >
          Sign in with a code from the app you set up before.
        </Notice>
      );
    }
    return (
      <Notice
        tone="critical"
        role="alert"
        title="Could not start the setup"
        action={
          <Button
            variant="secondary"
            pending={setup.isFetching}
            onClick={() => void setup.refetch()}
          >
            Try again
          </Button>
        }
      >
        {describeError(setup.error)}
      </Notice>
    );
  }

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    confirm.mutate(values);
  });

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="scan-heading" className="flex flex-col gap-4">
        <h2 id="scan-heading" className="text-lg font-semibold text-ink">
          Scan the QR code
        </h2>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="shrink-0 self-start rounded-surface border border-line bg-white p-3">
            {setup.data ? (
              <Suspense fallback={<Skeleton className="size-[168px]" />}>
                <QRCodeSVG
                  value={setup.data.otpauth_url}
                  size={168}
                  level="M"
                  marginSize={0}
                  role="img"
                  aria-label="QR code for your authenticator app"
                />
              </Suspense>
            ) : (
              <Skeleton className="size-[168px]" />
            )}
          </div>
          <p className="text-sm text-ink">
            Open an authenticator app on your phone, such as Microsoft Authenticator or Google
            Authenticator, choose to add an account, and scan this code. The app then shows a new
            6-digit code every 30 seconds.
          </p>
        </div>
        <details className="group rounded-control border border-line bg-surface px-4 py-3 text-sm">
          <summary className="cursor-pointer font-semibold text-ink">
            Can&rsquo;t scan the code? Enter a setup key instead
          </summary>
          <div className="mt-3 flex flex-col gap-2">
            <p className="text-ink-muted">
              In the app, choose to enter a key by hand, and type this key. Choose a time-based code
              if asked.
            </p>
            {setup.data ? (
              <p
                aria-label={`Setup key: ${setup.data.secret.split('').join(' ')}`}
                className="font-mono text-base font-semibold tracking-wider break-all text-ink select-all"
              >
                {groupSecret(setup.data.secret)}
              </p>
            ) : (
              <Skeleton className="h-6 w-64" />
            )}
          </div>
        </details>
      </section>

      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <FormAlert message={formError} />
        <Field
          label="6-digit code"
          required
          hint="The code your app shows for Medbridge."
          error={form.formState.errors.code?.message}
        >
          <CodeInput {...form.register('code')} />
        </Field>
        <Button type="submit" size="lg" pending={confirm.isPending} disabled={!setup.data}>
          Confirm and sign in
        </Button>
      </form>
    </div>
  );
}
