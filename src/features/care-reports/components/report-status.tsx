import { StatusPill, statusIcons, type Tone } from '@/design-system';
import type { CareReportStatus } from '../types';

const statuses: Record<
  CareReportStatus,
  { tone: Tone; icon: keyof typeof statusIcons; label: string }
> = {
  draft: { tone: 'neutral', icon: 'inactive', label: 'Being written' },
  submitted: { tone: 'caution', icon: 'pending', label: 'Waiting for review' },
  returned: { tone: 'info', icon: 'info', label: 'Returned to caregiver' },
  approved: { tone: 'positive', icon: 'active', label: 'Approved' },
};

export const REPORT_STATUS_LABELS = Object.fromEntries(
  Object.entries(statuses).map(([status, { label }]) => [status, label]),
) as Record<CareReportStatus, string>;

/** Care report status in words. */
export function CareReportStatusPill({ status }: { status: CareReportStatus }) {
  const { tone, icon, label } = statuses[status];
  return (
    <StatusPill tone={tone} icon={statusIcons[icon]}>
      {label}
    </StatusPill>
  );
}
