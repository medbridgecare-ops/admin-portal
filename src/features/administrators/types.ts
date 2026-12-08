import type { AdminRole } from '@/features/auth/types';

export type { Administrator, AdminRole } from '@/features/auth/types';
export { ROLE_LABELS } from '@/features/auth/types';

/** Body of `POST /admin/administrators` (StoreAdministratorRequest). */
export interface InviteInput {
  name: string;
  email: string;
  role: AdminRole;
}

/** ListAdministratorsRequest: sortable fields and filters. */
export type AdministratorSort = 'name' | 'email' | 'role' | 'created_at';
export type AdministratorFilter = 'role' | 'status';
