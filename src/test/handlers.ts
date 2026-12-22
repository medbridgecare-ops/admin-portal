import { http, HttpResponse } from 'msw';
import { API_BASE, CSRF_COOKIE_URL } from '@/lib/api/config';
import type { ApiErrors, PaginationMeta } from '@/lib/api';

/** Full URL for an API path, for use in test handlers. */
export const apiUrl = (path: string) => `${API_BASE}${path}`;

export function ok<T>(data: T, message = 'OK', init?: ResponseInit) {
  return HttpResponse.json({ status: true, message, data, meta: null, errors: null }, init);
}

export function okPage<T>(data: T[], meta: Partial<PaginationMeta> = {}) {
  return HttpResponse.json({
    status: true,
    message: 'OK',
    data,
    meta: { current_page: 1, last_page: 1, per_page: 15, total: data.length, ...meta },
    errors: null,
  });
}

export function fail(status: number, message: string, errors: ApiErrors | null = null) {
  return HttpResponse.json({ status: false, message, data: null, meta: null, errors }, { status });
}

/** Sanctum sets the cookie; in jsdom we set it directly so the client can read it. */
export const csrfHandler = http.get(CSRF_COOKIE_URL, () => {
  document.cookie = 'XSRF-TOKEN=test-token%3D; path=/';
  return new HttpResponse(null, { status: 204 });
});

/** The home page loads the signed-in admin's recent activity; empty unless a test says otherwise. */
export const homeHandler = http.get(apiUrl('/admin/activity-log'), () => okPage([]));

/** Caregiver records list the caregiver's zones; none unless a test says otherwise. */
export const zonesHandler = http.get(apiUrl('/admin/service-areas'), () => okPage([]));

/** And what is waiting for an administrator; nothing unless a test says otherwise. */
export const needsAttentionHandler = http.get(apiUrl('/admin/needs-attention'), () =>
  ok({
    leave_requests: { pending: 0 },
    visits: { needs_cover: 0, next_starts_at: null },
    care_reports: { awaiting_review: 0 },
    timesheets: { awaiting_review: 0, awaiting_approval: 0, weeks: [] },
  }),
);

export const baseHandlers = [csrfHandler, homeHandler, zonesHandler, needsAttentionHandler];
