import type { AdminRole } from '@/features/auth/types';

/**
 * What the portal shows each role. This is a UX layer only: the API enforces every rule
 * (CLAUDE.md). Screens check permissions, never role names, so new roles (support agent,
 * coordinator) only need an entry here.
 */
export type Permission =
  | 'administrators.manage' // API ADM-7: Super admin only
  | 'caregivers.manage' // CG-1: any active administrator
  | 'patients.manage' // PT-5
  | 'leave.manage' // LeaveRequestPolicy: any active administrator
  | 'zones.manage' // ServiceAreaPolicy: any active administrator
  | 'schedule.manage' // ShiftPolicy: any active administrator
  | 'notices.manage' // NoticePolicy: any active administrator
  | 'timesheets.manage' // TimesheetPolicy: any active administrator
  | 'care-reports.manage' // CareReportPolicy: any active administrator
  | 'notifications.read' // any active administrator
  | 'activity-log.read'; // ADM-7

const shared: Permission[] = [
  'caregivers.manage',
  'patients.manage',
  'leave.manage',
  'zones.manage',
  'schedule.manage',
  'notices.manage',
  'timesheets.manage',
  'care-reports.manage',
  'notifications.read',
  'activity-log.read',
];

const grants: Record<AdminRole, ReadonlySet<Permission>> = {
  administrator: new Set(shared),
  super_admin: new Set<Permission>([...shared, 'administrators.manage']),
};

export function can(role: AdminRole | undefined, permission: Permission): boolean {
  return role ? (grants[role]?.has(permission) ?? false) : false;
}
