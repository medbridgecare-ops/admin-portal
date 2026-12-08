/** Matches `Caregiver` in openapi.yaml. */
export interface Caregiver {
  id: number;
  user_id: number;
  name: string;
  email: string;
  phone: string;
  status: 'active' | 'deactivated';
  access_code_status: 'active' | 'revoked' | 'none';
  created_at: string;
}

/** Create and issue responses add the code, which the API returns this once only. */
export interface CaregiverWithCode extends Caregiver {
  access_code: string;
}

export interface CaregiverInput {
  name: string;
  email: string;
  phone: string;
}

export type CaregiverSort = 'name' | 'email' | 'created_at';
export type CaregiverFilter = 'status';
