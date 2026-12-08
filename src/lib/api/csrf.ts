import { CSRF_COOKIE_URL } from './config';

const XSRF_COOKIE = 'XSRF-TOKEN';

/** Reads the XSRF-TOKEN cookie afresh; it rotates during sign-in, so never cache it. */
export function readXsrfToken(): string | null {
  for (const part of document.cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === XSRF_COOKIE) return decodeURIComponent(rest.join('='));
  }
  return null;
}

let pending: Promise<void> | null = null;

/** Asks Sanctum to set a fresh CSRF cookie. Concurrent callers share one request. */
export function refreshCsrfCookie(): Promise<void> {
  pending ??= fetch(CSRF_COOKIE_URL, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
    .then(() => undefined)
    .finally(() => {
      pending = null;
    });
  return pending;
}

export async function ensureXsrfToken(): Promise<string | null> {
  const existing = readXsrfToken();
  if (existing) return existing;
  await refreshCsrfCookie();
  return readXsrfToken();
}
