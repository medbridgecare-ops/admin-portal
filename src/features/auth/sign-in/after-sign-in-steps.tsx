import { Button, Notice, SecretReveal } from '@/design-system';

/** Shown once, right after the authenticator app is set up. */
export function RecoveryCodesStep({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return (
    <SecretReveal
      secrets={codes}
      label="recovery codes"
      instructions="Each code lets you sign in once if you lose your phone. Keep them somewhere safe away from your phone, such as a password manager. They will not be shown again."
      acknowledgement="I have saved my recovery codes"
      doneLabel="Continue to the portal"
      onDone={onDone}
    />
  );
}

/** After signing in with a recovery code: say how many remain and what to do about the app. */
export function RecoveryUsedStep({ remaining, onDone }: { remaining: number; onDone: () => void }) {
  const none = remaining === 0;
  return (
    <div className="flex flex-col gap-6">
      <Notice
        tone={none ? 'critical' : 'caution'}
        title={
          none
            ? 'You have no recovery codes left'
            : `You have ${remaining} recovery code${remaining === 1 ? '' : 's'} left`
        }
      >
        If you no longer have your authenticator app, ask a Super admin to reset your second factor.
        You can then set up the app again the next time you sign in, and get new recovery codes.
      </Notice>
      <Button size="lg" onClick={onDone}>
        Continue to the portal
      </Button>
    </div>
  );
}
