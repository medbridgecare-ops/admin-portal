import { API_BASE } from './config';
import { ensureXsrfToken, refreshCsrfCookie } from './csrf';
import { ApiError } from './errors';
import { emitUnauthenticated } from './events';
import { listParamsToQuery, toSearchString } from './query-string';
import type { Envelope, ListParams, Page, PaginationMeta, Query } from './types';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
}

const isWrite = (method: Method) => method !== 'GET';

async function send(method: Method, path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (isWrite(method)) {
    const token = await ensureXsrfToken();
    if (token) headers['X-XSRF-TOKEN'] = token;
  }

  try {
    return await fetch(`${API_BASE}${path}${toSearchString(options.query)}`, {
      method,
      headers,
      credentials: 'include',
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'Network request failed');
  }
}

async function parse<T, M>(response: Response): Promise<Envelope<T, M>> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(response.ok ? 500 : response.status, 'Unreadable response from the server');
  }
  const envelope = body as Envelope<T, M>;
  if (!response.ok || envelope?.status !== true) {
    const retryAfter = Number.parseInt(response.headers.get('Retry-After') ?? '', 10);
    throw new ApiError(
      response.ok ? 500 : response.status,
      typeof envelope?.message === 'string' ? envelope.message : response.statusText,
      envelope?.errors ?? null,
      Number.isFinite(retryAfter) ? retryAfter : null,
    );
  }
  return envelope;
}

/**
 * Sends a request to /api/v1 with the admin session cookie and returns the full envelope.
 * Writes carry the CSRF header; a 419 refreshes the cookie and retries once.
 */
export async function request<T, M = null>(
  method: Method,
  path: string,
  options: RequestOptions = {},
): Promise<Envelope<T, M>> {
  let response = await send(method, path, options);
  if (response.status === 419 && isWrite(method)) {
    await refreshCsrfCookie();
    response = await send(method, path, options);
  }
  if (response.status === 401) emitUnauthenticated();
  return parse<T, M>(response);
}

/**
 * Fetches a file. Success is the raw body; a refusal is the usual JSON envelope.
 */
async function download(path: string): Promise<Blob> {
  const response = await send('GET', path, {});
  if (response.status === 401) emitUnauthenticated();
  if (!response.ok) {
    await parse(response);
  }
  return response.blob();
}

export const api = {
  download,
  async get<T>(path: string, options?: Omit<RequestOptions, 'body'>): Promise<T> {
    return (await request<T>('GET', path, options)).data;
  },
  async getPage<T>(path: string, params: ListParams, signal?: AbortSignal): Promise<Page<T>> {
    const envelope = await request<T[], PaginationMeta>('GET', path, {
      query: listParamsToQuery(params),
      signal,
    });
    return { data: envelope.data, meta: envelope.meta };
  },
  async post<T = null>(path: string, body?: unknown): Promise<T> {
    return (await request<T>('POST', path, { body })).data;
  },
  async put<T>(path: string, body: unknown): Promise<T> {
    return (await request<T>('PUT', path, { body })).data;
  },
  async patch<T>(path: string, body: unknown): Promise<T> {
    return (await request<T>('PATCH', path, { body })).data;
  },
  async delete<T = null>(path: string): Promise<T> {
    return (await request<T>('DELETE', path)).data;
  },
};
