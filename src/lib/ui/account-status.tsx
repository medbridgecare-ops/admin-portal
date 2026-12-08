import { StatusPill, statusIcons } from '@/design-system';

/** Active or deactivated, for any account (caregiver, administrator). Always shown in words. */
export function AccountStatus({ status }: { status: 'active' | 'deactivated' }) {
  return status === 'active' ? (
    <StatusPill tone="positive" icon={statusIcons.active}>
      Active
    </StatusPill>
  ) : (
    <StatusPill tone="neutral" icon={statusIcons.inactive}>
      Deactivated
    </StatusPill>
  );
}
