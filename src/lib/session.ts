/**
 * Admin session shared constants. The admin tokens live only in httpOnly cookies:
 * `sp_admin` (short-lived access token) and `sp_admin_rt` (refresh token). They are set/cleared by
 * `src/app/api/session/route.ts`, renewed and attached to backend calls by
 * `src/app/api/backend/[...path]/route.ts` (see `src/lib/server/admin-session.ts`) and checked
 * (presence only) by `src/proxy.ts`. Client JS never sees either token.
 */
export const SESSION_COOKIE = 'sp_admin';
export const REFRESH_COOKIE = 'sp_admin_rt';

export const LOGIN_PATH = '/login';
export const HOME_PATH = '/overview';

/**
 * Only same-origin, in-app paths are allowed as a post-login redirect target
 * (no `//evil.com`, no `/api/...`, no loop back to `/login`).
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return HOME_PATH;
  if (next === LOGIN_PATH || next.startsWith(`${LOGIN_PATH}?`) || next.startsWith('/api/')) return HOME_PATH;
  return next;
}

export function loginUrl(next?: string): string {
  return next && next !== '/' ? `${LOGIN_PATH}?next=${encodeURIComponent(next)}` : LOGIN_PATH;
}

/**
 * 401 codes that are about the submitted credentials, not the session — e.g. a wrong *current*
 * password on `POST /admin/me/password`. These must not log the admin out.
 */
const CREDENTIAL_ERROR_CODES = new Set(['INVALID_CREDENTIALS', 'TOTP_REQUIRED', 'TOTP_INVALID']);

/** True when a backend response means the admin session is gone (expired/revoked token, disabled admin). */
export function isSessionExpired(status: number, code: string | undefined): boolean {
  return status === 401 && !(code && CREDENTIAL_ERROR_CODES.has(code));
}
