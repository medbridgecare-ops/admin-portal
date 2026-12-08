import { StatusPill, statusIcons } from '@/design-system';
import type { Caregiver } from '../types';

export { AccountStatus } from '@/lib/ui/account-status';

const codeStatus = {
  active: { tone: 'positive', icon: statusIcons.active, label: 'Code active' },
  revoked: { tone: 'critical', icon: statusIcons.revoked, label: 'Code revoked' },
  none: { tone: 'neutral', icon: statusIcons.none, label: 'No code' },
} as const;

/**
 * Access code state, in words: the app cannot be opened without an active code. A revoked
 * code is critical only on an active account, where it needs action; deactivation revokes the
 * code as a matter of course.
 */
export function CodeStatus({
  status,
  accountActive,
}: {
  status: Caregiver['access_code_status'];
  accountActive: boolean;
}) {
  const { icon, label } = codeStatus[status];
  const tone = accountActive ? codeStatus[status].tone : 'neutral';
  return (
    <StatusPill tone={tone} icon={icon}>
      {label}
    </StatusPill>
  );
}
