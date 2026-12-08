import { useState } from 'react';
import { useLocation } from 'react-router';
import type { Administrator } from '../types';
import { AuthLayout, type AuthStep } from '../components/auth-layout';
import { useSession } from '../session';
import { RecoveryCodesStep, RecoveryUsedStep } from '../sign-in/after-sign-in-steps';
import { ChallengeStep } from '../sign-in/challenge-step';
import { PasswordStep, type PasswordNotice } from '../sign-in/password-step';
import { SetupStep } from '../sign-in/setup-step';

/**
 * The sign-in sequence (openapi.yaml, "Admin portal sign-in"). Held in memory only: nothing
 * about it goes into the URL or browser storage (TD-7). A reload starts again at the password.
 */
/** Route state another page can pass to `/sign-in`, e.g. after setting a password. */
export interface SignInState {
  notice?: PasswordNotice;
  from?: string;
}

type Stage =
  | { step: 'password'; notice: PasswordNotice }
  | { step: 'setup' }
  | { step: 'challenge' }
  | { step: 'recovery-codes'; admin: Administrator; codes: string[] }
  | { step: 'recovery-used'; admin: Administrator; remaining: number };

function stepsFor(stage: Stage['step']): AuthStep[] {
  const labels =
    stage === 'setup' || stage === 'recovery-codes'
      ? ['Password', 'Set up authenticator', 'Save recovery codes']
      : ['Password', 'Authenticator code'];
  const position = {
    password: 0,
    setup: 1,
    challenge: 1,
    'recovery-used': 1,
    'recovery-codes': 2,
  }[stage];
  return labels.map((label, index) => ({
    label,
    state: index < position ? 'done' : index === position ? 'current' : 'upcoming',
  }));
}

export function SignInPage() {
  const { session, signedIn } = useSession();
  const location = useLocation();
  const [stage, setStage] = useState<Stage>(() => {
    const sent = (location.state as SignInState | null)?.notice;
    const ended = session.status === 'signed-out' && session.reason === 'expired';
    return { step: 'password', notice: sent ?? (ended ? 'session-ended' : null) };
  });

  const expired = () => setStage({ step: 'password', notice: 'sign-in-expired' });
  const steps = stepsFor(stage.step);

  switch (stage.step) {
    case 'password':
      return (
        <AuthLayout
          title="Sign in"
          description="Use the email address and password for your Medbridge admin account."
          steps={steps}
        >
          <PasswordStep notice={stage.notice} onPassed={(next) => setStage({ step: next })} />
        </AuthLayout>
      );
    case 'setup':
      return (
        <AuthLayout
          title="Set up your authenticator app"
          description="Your account needs a second step at every sign-in: a code from an app on your phone. This is a one-time setup."
          steps={steps}
        >
          <SetupStep
            onExpired={expired}
            onAlreadySetUp={() => setStage({ step: 'challenge' })}
            onConfirmed={({ administrator, recovery_codes }) =>
              setStage({ step: 'recovery-codes', admin: administrator, codes: recovery_codes })
            }
          />
        </AuthLayout>
      );
    case 'challenge':
      return (
        <AuthLayout
          title="Enter your authenticator code"
          description="Your password is correct. Now confirm it is you with your authenticator app."
          steps={steps}
        >
          <ChallengeStep
            onExpired={expired}
            onNotSetUp={() => setStage({ step: 'setup' })}
            onSignedIn={({ administrator, recovery_codes_remaining }) =>
              recovery_codes_remaining === undefined
                ? signedIn(administrator)
                : setStage({
                    step: 'recovery-used',
                    admin: administrator,
                    remaining: recovery_codes_remaining,
                  })
            }
          />
        </AuthLayout>
      );
    case 'recovery-codes':
      return (
        <AuthLayout
          title="Save your recovery codes"
          description="You are signed in. Save these codes before you continue."
          steps={steps}
        >
          <RecoveryCodesStep codes={stage.codes} onDone={() => signedIn(stage.admin)} />
        </AuthLayout>
      );
    case 'recovery-used':
      return (
        <AuthLayout title="You signed in with a recovery code" steps={steps}>
          <RecoveryUsedStep remaining={stage.remaining} onDone={() => signedIn(stage.admin)} />
        </AuthLayout>
      );
  }
}
