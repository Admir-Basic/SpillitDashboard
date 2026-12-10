import type { NextRequest } from 'next/server';

import { SESSION_COOKIE, isSessionExpired } from '@/lib/session';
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
 * The browser never sees the token; every dashboard API call (orval client included) goes through here.
 */

/**
 * Response headers worth passing back (content + downloads such as CSV exports).
 * Not content-length / content-encoding: fetch() already decompressed the body.
 */
const PASS_RESPONSE_HEADERS = ['content-type', 'content-disposition', 'etag', 'last-modified'];
/** Request headers worth forwarding besides the ones we set. */
const PASS_REQUEST_HEADERS = ['content-type', 'accept', 'accept-language', 'if-none-match', 'idempotency-key'];

function clearSessionCookie(response: Response): Response {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  response.headers.append('set-cookie', `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict${secure}`);
  return response;
}

async function forward(request: NextRequest, ctx: RouteContext<'/api/backend/[...path]'>): Promise<Response> {
  if (isCrossSite(request)) return errorResponse(403, 'CROSS_SITE', 'Cross-site request refused.');

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return errorResponse(401, 'UNAUTHORIZED', 'Not signed in.');

  const { path } = await ctx.params;
  if (path.some((segment) => segment === '.' || segment === '..' || segment === '')) {
    return errorResponse(400, 'BAD_PATH', 'Invalid API path.');
  }
  const target = `${API_URL}/v1/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`;

  const headers = new Headers({ authorization: `Bearer ${token}` });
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

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
  } catch {
    return backendUnavailable();
  }

  const responseHeaders = new Headers({ 'cache-control': 'no-store' });
  for (const name of PASS_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }

  const noBody = upstream.status === 204 || upstream.status === 205 || upstream.status === 304 || request.method === 'HEAD';

  if (upstream.status === 401) {
    // Expired / revoked token or disabled admin: drop the cookie so `proxy.ts` sends the user to /login
    // (otherwise /login would bounce back to /overview while the cookie still exists). A 401 about
    // submitted credentials (wrong current password, wrong 2FA code) keeps the session.
    const text = await upstream.text();
    let code: string | undefined;
    try {
      const parsed = JSON.parse(text) as { code?: unknown };
      code = typeof parsed.code === 'string' ? parsed.code : undefined;
    } catch {
      code = undefined;
    }
    const response = new Response(text || null, { status: 401, headers: responseHeaders });
    return isSessionExpired(401, code) ? clearSessionCookie(response) : response;
  }

  return new Response(noBody ? null : upstream.body, { status: upstream.status, headers: responseHeaders });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
