import { CircleCheck, Info, OctagonAlert, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../cn';

type NoticeTone = 'info' | 'positive' | 'caution' | 'critical';

const styles: Record<NoticeTone, { box: string; tint: string; icon: LucideIcon }> = {
  info: { box: 'border-info bg-info-soft', tint: 'text-info', icon: Info },
  positive: { box: 'border-positive bg-positive-soft', tint: 'text-positive', icon: CircleCheck },
  caution: { box: 'border-caution bg-caution-soft', tint: 'text-caution', icon: TriangleAlert },
  critical: {
    box: 'border-critical bg-critical-soft',
    tint: 'text-critical-strong',
    icon: OctagonAlert,
  },
};

export interface NoticeProps {
  tone?: NoticeTone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  /** `alert` interrupts screen readers; use it only for errors that just appeared. */
  role?: 'alert' | 'status';
  className?: string;
}

/** An inline message band with a strong left rule, like a flag on a paper record. */
export function Notice({ tone = 'info', title, children, action, role, className }: NoticeProps) {
  const { box, tint, icon: Icon } = styles[tone];
  return (
    <div
      role={role}
      className={cn(
        'flex gap-3 rounded-control border-l-4 px-4 py-3 text-sm text-ink',
        box,
        className,
      )}
    >
      <Icon
        aria-hidden
        className={cn('mt-0.5 size-[1.125rem] shrink-0', tint)}
        strokeWidth={2.25}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-ink">{children}</div> : null}
        {action ? <div className="mt-1">{action}</div> : null}
      </div>
    </div>
  );
}
