/**
 * Custom fetch mutator used by the orval-generated client (src/api/generated/), plus a tiny
 * typed helper (`api`) for hand-written calls. Hand-written — safe to edit. Generated files are not.
 *
 * All requests go to the same-origin proxy `/api/backend/*`, which attaches the admin token from
 * the httpOnly session cookie and forwards to `${API_URL}/v1/*`. Never put the token in JS.
 * Generated paths look like `/v1/admin/users?page=1` → `/api/backend/admin/users?page=1`.
 *
 * Client-side only (relative URLs, `window` redirect on 401).
 */

import { isSessionExpired, loginUrl } from '@/lib/session';

export const BACKEND_PROXY_PREFIX = '/api/backend';

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(ApiError.messageFrom(status, body));
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }

  /** Backend error code (`INVALID_CREDENTIALS`, `TOTP_REQUIRED`, `FORBIDDEN_ROLE`, …), if any. */
  get code(): string | undefined {
    const code = isRecord(this.body) ? this.body.code : undefined;
    return typeof code === 'string' ? code : undefined;
  }

  private static messageFrom(status: number, body: unknown): string {
    const message = isRecord(body) ? body.message : undefined;
    if (typeof message === 'string' && message) return message;
    if (Array.isArray(message) && typeof message[0] === 'string') return message[0];
    return `API request failed with status ${status}`;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** `/v1/admin/me?x=1` → `/api/backend/admin/me?x=1`. Already-proxied and absolute URLs pass through. */
export function toProxyUrl(url: string): string {
  if (/^https?:\/\//i.test(url) || url.startsWith(`${BACKEND_PROXY_PREFIX}/`)) return url;
  const path = url.startsWith('/') ? url : `/${url}`;
  const withoutVersion = path.replace(/^\/v1(?=\/|\?|$)/, '');
  return `${BACKEND_PROXY_PREFIX}${withoutVersion || '/'}`;
}

const NO_BODY_STATUSES = new Set([204, 205, 304]);

async function parseBody(response: Response): Promise<unknown> {
  if (NO_BODY_STATUSES.has(response.status)) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('json')) return text;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

let redirectingToLogin = false;

function redirectToLogin() {
  if (typeof window === 'undefined' || redirectingToLogin) return;
  const { pathname, search } = window.location;
  if (pathname === '/login') return;
  redirectingToLogin = true;
  window.location.assign(loginUrl(`${pathname}${search}`));
}

export async function customFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');

  const response = await fetch(toProxyUrl(url), {
    ...options,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  const body = await parseBody(response);
  if (!response.ok) {
    const error = new ApiError(response.status, body);
    if (isSessionExpired(error.status, error.code)) redirectToLogin();
    throw error;
  }
  return body as T;
}

export default customFetch;

// ───────────────────────── Hand-written calls ─────────────────────────

type Query = Record<string, string | number | boolean | null | undefined>;

type RequestOptions = {
  query?: Query;
  /** JSON body (serialized + content-type set automatically). */
  json?: unknown;
  signal?: AbortSignal;
  headers?: HeadersInit;
};

function withQuery(path: string, query?: Query): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}${path.includes('?') ? '&' : '?'}${qs}` : path;
}

function request<T>(method: string, path: string, { query, json, signal, headers }: RequestOptions = {}) {
  const init: RequestInit = { method, signal, headers: new Headers(headers) };
  if (json !== undefined) {
    (init.headers as Headers).set('Content-Type', 'application/json');
    init.body = JSON.stringify(json);
  }
  return customFetch<T>(withQuery(path, query), init);
}

/**
 * Typed helper for endpoints without generated hooks yet. Paths are backend paths without `/v1`
 * (a leading `/v1` is also accepted): `api.get<AdminProfile>('/admin/me')`.
 */
export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'json'>) => request<T>('GET', path, options),
  post: <T>(path: string, json?: unknown, options?: RequestOptions) => request<T>('POST', path, { ...options, json }),
  put: <T>(path: string, json?: unknown, options?: RequestOptions) => request<T>('PUT', path, { ...options, json }),
  patch: <T>(path: string, json?: unknown, options?: RequestOptions) => request<T>('PATCH', path, { ...options, json }),
  delete: <T>(path: string, options?: RequestOptions) => request<T>('DELETE', path, options),
};
