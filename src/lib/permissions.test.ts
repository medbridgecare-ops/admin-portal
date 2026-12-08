import { describe, expect, it } from 'vitest';
import { can } from './permissions';

describe('permissions', () => {
  it('lets only Super admins manage administrators', () => {
    expect(can('super_admin', 'administrators.manage')).toBe(true);
    expect(can('administrator', 'administrators.manage')).toBe(false);
  });

  it('lets any administrator manage caregivers and patients and read the log', () => {
    for (const role of ['administrator', 'super_admin'] as const) {
      expect(can(role, 'caregivers.manage')).toBe(true);
      expect(can(role, 'patients.manage')).toBe(true);
      expect(can(role, 'activity-log.read')).toBe(true);
    }
  });

  it('grants nothing without a role', () => {
    expect(can(undefined, 'patients.manage')).toBe(false);
  });
});
