/** Matches `Administrator` in openapi.yaml. */
export type AdminRole = 'administrator' | 'super_admin';

export interface Administrator {
  id: number;
  user_id: number;
  name: string;
  email: string;
  role: AdminRole;
  status: 'active' | 'deactivated';
  two_factor_enabled: boolean;
  created_at: string;
}

export const ROLE_LABELS: Record<AdminRole, string> = {
  administrator: 'Administrator',
  super_admin: 'Super admin',
};
