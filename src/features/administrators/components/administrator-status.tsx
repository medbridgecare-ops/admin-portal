import { StatusPill, statusIcons } from '@/design-system';
import { ROLE_LABELS, type Administrator } from '../types';

/**
 * Whether the authenticator app is set up. Without it the admin is asked to set one up at their
 * next sign-in (after an invitation, or after a Super admin resets it). On a deactivated account
 * the state is shown in neutral tone: nothing needs doing while the account cannot sign in.
 */
export function SecondFactorStatus({
  enabled,
  accountActive,
}: {
  enabled: boolean;
  accountActive: boolean;
}) {
  const tone = !accountActive ? 'neutral' : enabled ? 'positive' : 'caution';
  return enabled ? (
    <StatusPill tone={tone} icon={statusIcons.active}>
      Set up
    </StatusPill>
  ) : (
    <StatusPill tone={tone} icon={statusIcons.pending}>
      Not set up
    </StatusPill>
  );
}

export function RoleLabel({ role }: { role: Administrator['role'] }) {
  return (
    <span className={role === 'super_admin' ? 'font-semibold' : undefined}>
      {ROLE_LABELS[role]}
    </span>
  );
}
