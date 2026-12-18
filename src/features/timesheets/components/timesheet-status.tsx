import { StatusPill, statusIcons } from '@/design-system';
import type { TimesheetStatus } from '../types';

const statuses = {
  open: { tone: 'caution', icon: statusIcons.pending, label: 'Waiting for review' },
  reviewed: { tone: 'info', icon: statusIcons.info, label: 'Waiting for approval' },
  approved: { tone: 'positive', icon: statusIcons.active, label: 'Approved' },
} as const;

export function TimesheetStatusPill({ status }: { status: TimesheetStatus }) {
  const { tone, icon, label } = statuses[status];
  return (
    <StatusPill tone={tone} icon={icon}>
      {label}
    </StatusPill>
  );
}
