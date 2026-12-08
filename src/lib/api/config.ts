/** Local Laravel dev server. Production builds must set VITE_API_URL (checked in vite.config.ts). */
const DEV_API_URL = 'http://localhost:8000';

/** Origin of the Medbridge API, without a trailing slash. */
export const API_ORIGIN = (import.meta.env.VITE_API_URL || DEV_API_URL).replace(/\/+$/, '');

/** Versioned API base. Every endpoint path is relative to this. */
export const API_BASE = `${API_ORIGIN}/api/v1`;

/** Sanctum's CSRF cookie route sits outside /api/v1 and is not wrapped in the envelope. */
export const CSRF_COOKIE_URL = `${API_ORIGIN}/sanctum/csrf-cookie`;
