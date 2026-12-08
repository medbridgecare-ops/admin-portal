import { api } from '@/lib/api';
import type { Administrator } from './types';

/** Admin sign-in endpoints (openapi.yaml, "Admin sign-in"). Screens handle the errors. */

export type SecondFactorStep = 'setup' | 'challenge';

export interface TwoFactorSetup {
  /** Base32 secret, for typing into an authenticator app by hand. */
  secret: string;
  /** Rendered as a QR code in the browser only (TD-7). */
  otpauth_url: string;
}

export interface ConfirmResult {
  administrator: Administrator;
  /** Shown once only. */
  recovery_codes: string[];
}

export interface ChallengeResult {
  administrator: Administrator;
  /** Present only when a recovery code was used. */
  recovery_codes_remaining?: number;
}

export type ChallengeInput = { code: string } | { recovery_code: string };

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ two_factor: SecondFactorStep }>('/admin/auth/login', { email, password }),
  setup: () => api.post<TwoFactorSetup>('/admin/auth/two-factor/setup'),
  confirm: (code: string) => api.post<ConfirmResult>('/admin/auth/two-factor/confirm', { code }),
  challenge: (input: ChallengeInput) =>
    api.post<ChallengeResult>('/admin/auth/two-factor/challenge', input),
  forgotPassword: (email: string) => api.post('/admin/auth/password/forgot', { email }),
  resetPassword: (input: {
    token: string;
    email: string;
    password: string;
    password_confirmation: string;
  }) => api.post('/admin/auth/password/reset', input),
};

/** Password length the API accepts (Password::defaults: 12 to 72). */
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 72;

/** Authenticator codes are often pasted or typed with a space: "123 456". */
export const normaliseCode = (value: string) => value.replace(/\s+/g, '');
