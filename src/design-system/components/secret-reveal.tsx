import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../cn';
import { Button } from './button';
import { Checkbox } from './input';
import { Notice } from './notice';

export interface SecretRevealProps {
  /** One code, or a list (e.g. recovery codes). */
  secrets: string[];
  /** What the codes are, for labels and copy text: "access code", "recovery codes". */
  label: string;
  /** Why it is shown once and what to do with it. */
  instructions: string;
  acknowledgement: string;
  onDone: () => void;
  doneLabel?: string;
}

/**
 * Shows a secret the server returns only once (access codes, recovery codes). Large
 * character-distinct type, copy, and an explicit acknowledgement before it can be dismissed.
 */
export function SecretReveal({
  secrets,
  label,
  instructions,
  acknowledgement,
  onDone,
  doneLabel = 'Done',
}: SecretRevealProps) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(secrets.join('\n'));
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Notice tone="caution" title="Shown once only">
        {instructions}
      </Notice>
      <ul
        aria-label={label}
        className={cn(
          'grid gap-2 rounded-surface border border-line-strong bg-sunken p-4',
          secrets.length > 1 ? 'grid-cols-2' : 'grid-cols-1',
        )}
      >
        {secrets.map((secret) => (
          <li
            key={secret}
            className={cn(
              'font-mono font-semibold tracking-wider text-ink select-all',
              secrets.length > 1 ? 'text-base' : 'text-2xl',
            )}
          >
            {secret}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={copy}>
          {copied ? <Check /> : <Copy />}
          {copied ? 'Copied' : `Copy ${label}`}
        </Button>
        <span role="status" className="text-xs text-ink-muted">
          {copyFailed
            ? 'Copying is blocked in this browser. Select the text and copy it instead.'
            : ''}
        </span>
      </div>
      <Checkbox
        label={acknowledgement}
        checked={saved}
        onChange={(event) => setSaved(event.target.checked)}
      />
      <div className="flex justify-end">
        <Button onClick={onDone} disabled={!saved}>
          {doneLabel}
        </Button>
      </div>
    </div>
  );
}
