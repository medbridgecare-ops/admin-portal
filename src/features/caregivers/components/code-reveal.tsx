import { SecretReveal } from '@/design-system';

/** One-time access code display. The code exists only in this component's props. */
export function CodeReveal({
  code,
  name,
  onDone,
  doneLabel,
}: {
  code: string;
  name: string;
  onDone: () => void;
  doneLabel?: string;
}) {
  return (
    <SecretReveal
      secrets={[code]}
      label="access code"
      instructions={`Give this code to ${name} in person or by phone. They enter it once in the Medbridge app, before signing in. It cannot be shown again: if it is lost, reissue a new one.`}
      acknowledgement="I have given the code to the caregiver, or noted it somewhere safe"
      doneLabel={doneLabel}
      onDone={onDone}
    />
  );
}
