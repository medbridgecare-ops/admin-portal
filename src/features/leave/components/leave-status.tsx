import { StatusPill, statusIcons } from '@/design-system';
import { ukToday } from '@/lib/format/dates';
import type { Leave } from '../types';

const statuses = {
  approved: { tone: 'positive', icon: statusIcons.active, label: 'Approved' },
  pending: { tone: 'caution', icon: statusIcons.pending, label: 'Waiting for a decision' },
  declined: { tone: 'neutral', icon: statusIcons.revoked, label: 'Declined' },
} as const;

/** Leave status in words. Only "Approved" exists until caregivers can request leave (phase 3). */
export function LeaveStatusPill({ status }: { status: Leave['status'] }) {
  const { tone, icon, label } = statuses[status];
  return (
    <StatusPill tone={tone} icon={icon}>
      {label}
    </StatusPill>
  );
}

/** Approved leave that covers today's UK date. */
export function isOnLeaveToday(leave: Leave, today = ukToday()): boolean {
  return leave.status === 'approved' && leave.starts_on <= today && today <= leave.ends_on;
}

export function OnLeaveToday() {
  return (
    <StatusPill tone="info" icon={statusIcons.info}>
      On leave today
    </StatusPill>
  );
}
