import {
  Ban,
  CircleCheck,
  CircleDashed,
  CircleMinus,
  Clock,
  Info,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../cn';

export type Tone = 'positive' | 'caution' | 'critical' | 'neutral' | 'info';

const toneStyles: Record<Tone, string> = {
  positive: 'bg-positive-soft text-positive',
  caution: 'bg-caution-soft text-caution',
  critical: 'bg-critical-soft text-critical-strong',
  neutral: 'bg-neutral-soft text-neutral',
  info: 'bg-info-soft text-info',
};

/** Named icons so the same state looks the same in every product. */
export const statusIcons = {
  active: CircleCheck,
  inactive: CircleMinus,
  revoked: Ban,
  none: CircleDashed,
  pending: Clock,
  warning: TriangleAlert,
  info: Info,
} satisfies Record<string, LucideIcon>;

export interface StatusPillProps {
  tone: Tone;
  icon: LucideIcon;
  /** Always visible: status is never shown by colour alone. */
  children: string;
  className?: string;
}

export function StatusPill({ tone, icon: Icon, children, className }: StatusPillProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        toneStyles[tone],
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.25} />
      {children}
    </span>
  );
}
