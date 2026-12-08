import { Input, type InputProps } from '@/design-system';

/** A 6-digit authenticator code: numeric keypad, one-time-code autofill, mono digits. */
export function CodeInput(props: Omit<InputProps, 'type' | 'inputMode'>) {
  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      spellCheck={false}
      maxLength={7}
      className="max-w-48 font-mono text-lg tracking-[0.2em]"
    />
  );
}
