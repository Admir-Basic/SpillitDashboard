import type { NextRequest } from 'next/server';

import { REFRESH_COOKIE, SESSION_COOKIE, isSessionExpired } from '@/lib/session';
import {
  clearSessionCookies,
  refreshSession,
  setSessionCookies,
  type BackendSession,
} from '@/lib/server/admin-session';
import {
  API_URL,
  BACKEND_TIMEOUT_MS,
  backendUnavailable,
  errorResponse,
  forwardedFor,
  isCrossSite,
} from '@/lib/server/backend';

/**
 * Authenticated pass-through to the backend: `/api/backend/<path>?<query>` → `${API_URL}/v1/<path>?<query>`
 * with `Authorization: Bearer <sp_admin cookie>`. Status, body and content headers come back unchanged.
 * The browser never sees the tokens; every dashboard API call (orval client included) goes through here.
 *
 * Session renewal: when the access cookie has expired (or the backend answers 401 for the token) and a refresh
 * cookie exists, the tokens are renewed once (`refreshSession`) and the request is sent again; the new cookies
 * ride on the response. A session the backend no longer accepts clears both cookies.
 */

/**
 * Response headers worth passing back (content + downloads such as CSV exports).
 * Not content-length / content-encoding: fetch() already decompressed the body.
 */
const PASS_RESPONSE_HEADERS = ['content-type', 'content-disposition', 'etag', 'last-modified'];
/** Request headers worth forwarding besides the ones we set. */
const PASS_REQUEST_HEADERS = ['content-type', 'accept', 'accept-language', 'if-none-match', 'idempotency-key'];

async function forward(request: NextRequest, ctx: RouteContext<'/api/backend/[...path]'>): Promise<Response> {
  if (isCrossSite(request)) return errorResponse(403, 'CROSS_SITE', 'Cross-site request refused.');

  let token = request.cookies.get(SESSION_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  let renewed: BackendSession | null = null;

  /** Renews the session; `null` = signed out (cookies must go), a Response = backend unreachable. */
  const renew = async (): Promise<'ok' | 'ended' | Response> => {
    if (!refreshToken) return 'ended';
    const result = await refreshSession(refreshToken, request);
    if (result === 'unavailable') return backendUnavailable();
    if (!result) return 'ended';
    renewed = result;
    token = result.accessToken;
    return 'ok';
  };
  const signedOut = (): Response => {
    const response = errorResponse(401, 'UNAUTHORIZED', 'Not signed in.');
    clearSessionCookies(response.headers);
    return response;
  };

  if (!token) {
    const outcome = await renew();
    if (outcome === 'ended') return signedOut();
    if (outcome instanceof Response) return outcome;
  }

  const { path } = await ctx.params;
  if (path.some((segment) => segment === '.' || segment === '..' || segment === '')) {
    return errorResponse(400, 'BAD_PATH', 'Invalid API path.');
  }
  const target = `${API_URL}/v1/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`;

  const headers = new Headers();
  for (const name of PASS_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (!headers.has('accept')) headers.set('accept', 'application/json');
  const ip = forwardedFor(request);
  if (ip) headers.set('x-forwarded-for', ip);

  let body: ArrayBuffer | undefined;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const buffer = await request.arrayBuffer();
    if (buffer.byteLength > 0) body = buffer;
  }

  const send = (): Promise<Response> => {
    headers.set('authorization', `Bearer ${token}`);
    return fetch(target, {
      method: request.method,
      headers,
      body,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
  };

  let upstream: Response;
  try {
    upstream = await send();
  } catch {
    return backendUnavailable();
  }

  // Access token rejected (expired, or its session ended): renew once and retry, unless we just renewed.
  if (upstream.status === 401 && !renewed && refreshToken) {
    const code = await readErrorCode(upstream.clone());
    if (isSessionExpired(401, code)) {
      const outcome = await renew();
      if (outcome === 'ended') return signedOut();
      if (outcome instanceof Response) return outcome;
      try {
        upstream = await send();
      } catch {
        return withSession(backendUnavailable(), renewed);
      }
    }
  }

  const responseHeaders = new Headers({ 'cache-control': 'no-store' });
  for (const name of PASS_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }

  const noBody = upstream.status === 204 || upstream.status === 205 || upstream.status === 304 || request.method === 'HEAD';

  if (upstream.status === 401) {
    // Session over (refresh failed or not possible) or disabled admin: drop both cookies so `proxy.ts` sends
    // the user to /login (otherwise /login would bounce back to /overview while a cookie still exists).
    // A 401 about submitted credentials (wrong current password, wrong 2FA code) keeps the session.
    const text = await upstream.text();
    const code = parseErrorCode(text);
    const response = new Response(text || null, { status: 401, headers: responseHeaders });
    if (isSessionExpired(401, code)) {
      clearSessionCookies(response.headers);
      return response;
    }
    return withSession(response, renewed);
  }

  return withSession(
    new Response(noBody ? null : upstream.body, { status: upstream.status, headers: responseHeaders }),
    renewed,
  );
}

function withSession(response: Response, session: BackendSession | null): Response {
  if (session) setSessionCookies(response.headers, session);
  return response;
}

function parseErrorCode(text: string): string | undefined {
  try {
    const parsed = JSON.parse(text) as { code?: unknown };
    return typeof parsed.code === 'string' ? parsed.code : undefined;
  } catch {
    return undefined;
  }
}

async function readErrorCode(response: Response): Promise<string | undefined> {
  return parseErrorCode(await response.text().catch(() => ''));
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
