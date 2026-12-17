import { StatusPill, statusIcons, type Tone } from '@/design-system';
import { STATUS_LABELS, type VisitStatus } from '../types';

const looks: Record<VisitStatus, { tone: Tone; icon: keyof typeof statusIcons }> = {
  planned: { tone: 'info', icon: 'info' },
  in_progress: { tone: 'caution', icon: 'info' },
  completed: { tone: 'positive', icon: 'active' },
  cancelled: { tone: 'neutral', icon: 'inactive' },
};

export function VisitStatusPill({ status }: { status: VisitStatus }) {
  const { tone, icon } = looks[status];
  return (
    <StatusPill tone={tone} icon={statusIcons[icon]}>
      {STATUS_LABELS[status]}
    </StatusPill>
  );
}
