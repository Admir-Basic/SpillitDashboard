/**
 * Server-only admin session handling. Two httpOnly cookies, never visible to client JS:
 * - `sp_admin`    short-lived access token (expires with the JWT, ~15 min)
 * - `sp_admin_rt` refresh token (single use, rotated on every refresh, ~7 days sliding)
 *
 * `/api/backend/*` renews the access token here when it is missing or the backend says it expired.
 * Refreshes are single-flight per refresh token: parallel requests share one backend call, and a result
 * is reused for a few seconds so requests that still carry the old cookie don't trip reuse detection.
 */
import { REFRESH_COOKIE, SESSION_COOKIE } from '@/lib/session';
import { API_URL, BACKEND_TIMEOUT_MS, forwardedFor } from '@/lib/server/backend';

export type BackendSession = {
  accessToken: string;
  expiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  admin: unknown;
};

/** Refresh outcome: new tokens, `null` = session is over (log out), `'unavailable'` = backend down (keep cookies). */
export type RefreshResult = BackendSession | null | 'unavailable';

const REUSE_MS = 20_000;
const inflight = new Map<string, Promise<RefreshResult>>();
const recent = new Map<string, { result: BackendSession; at: number }>();

export function isBackendSession(value: unknown): value is BackendSession {
  const v = value as Partial<BackendSession> | null;
  return !!v && typeof v.accessToken === 'string' && typeof v.refreshToken === 'string';
}

export function refreshSession(refreshToken: string, request: Request): Promise<RefreshResult> {
  const now = Date.now();
  for (const [key, entry] of recent) if (now - entry.at > REUSE_MS) recent.delete(key);
  const cached = recent.get(refreshToken);
  if (cached) return Promise.resolve(cached.result);

  const running = inflight.get(refreshToken);
  if (running) return running;

  const promise = callRefresh(refreshToken, request).finally(() => inflight.delete(refreshToken));
  inflight.set(refreshToken, promise);
  return promise;
}

async function callRefresh(refreshToken: string, request: Request): Promise<RefreshResult> {
  const headers = new Headers({ 'content-type': 'application/json', accept: 'application/json' });
  const ip = forwardedFor(request);
  if (ip) headers.set('x-forwarded-for', ip);
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/v1/admin/auth/refresh`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
  } catch {
    return 'unavailable';
  }
  if (upstream.status === 401 || upstream.status === 400) return null;
  if (!upstream.ok) return 'unavailable';
  const body = (await upstream.json().catch(() => null)) as unknown;
  if (!isBackendSession(body)) return 'unavailable';
  recent.set(refreshToken, { result: body, at: Date.now() });
  return body;
}

/** Ends the backend session (best effort — the cookies are cleared either way). */
export async function revokeSession(refreshToken: string): Promise<void> {
  try {
    await fetch(`${API_URL}/v1/admin/auth/logout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
  } catch {
    // Backend down: the refresh token still expires on its own.
  }
}

function cookie(name: string, value: string, expires: string | null): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const date = expires ? new Date(expires) : null;
  const lifetime = !value
    ? '; Max-Age=0'
    : date && !Number.isNaN(date.getTime())
      ? `; Expires=${date.toUTCString()}`
      : '';
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Strict${secure}${lifetime}`;
}

/** Appends `Set-Cookie` headers for a fresh session. */
export function setSessionCookies(headers: Headers, session: BackendSession): void {
  headers.append('set-cookie', cookie(SESSION_COOKIE, session.accessToken, session.expiresAt));
  headers.append('set-cookie', cookie(REFRESH_COOKIE, session.refreshToken, session.refreshTokenExpiresAt));
}

export function clearSessionCookies(headers: Headers): void {
  headers.append('set-cookie', cookie(SESSION_COOKIE, '', null));
  headers.append('set-cookie', cookie(REFRESH_COOKIE, '', null));
}
