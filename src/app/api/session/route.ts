import { NextResponse, type NextRequest } from 'next/server';

import { REFRESH_COOKIE } from '@/lib/session';
import { clearSessionCookies, isBackendSession, revokeSession, setSessionCookies } from '@/lib/server/admin-session';
import {
  API_URL,
  BACKEND_TIMEOUT_MS,
  backendUnavailable,
  errorResponse,
  forwardedFor,
  isCrossSite,
} from '@/lib/server/backend';

type LoginBody = { email?: unknown; password?: unknown; totp?: unknown };

/**
 * POST /api/session — admin login.
 * Forwards `{ email, password, totp? }` to `POST /v1/admin/auth/login`; on success stores the
 * access + refresh tokens in httpOnly cookies (`sp_admin`, `sp_admin_rt`) and returns only `{ admin }`.
 * Backend errors (`{ statusCode, code, message }`, e.g. TOTP_REQUIRED) are passed through as-is.
 */
export async function POST(request: NextRequest) {
  if (isCrossSite(request)) return errorResponse(403, 'CROSS_SITE', 'Cross-site request refused.');

  let input: LoginBody;
  try {
    input = (await request.json()) as LoginBody;
  } catch {
    return errorResponse(400, 'VALIDATION', 'Expected a JSON body.');
  }

  const payload = {
    email: typeof input.email === 'string' ? input.email.trim() : input.email,
    password: input.password,
    ...(typeof input.totp === 'string' && input.totp.trim() ? { totp: input.totp.trim() } : {}),
  };

  const headers = new Headers({ 'content-type': 'application/json', accept: 'application/json' });
  const ip = forwardedFor(request);
  if (ip) headers.set('x-forwarded-for', ip);

  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/v1/admin/auth/login`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      cache: 'no-store',
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
  } catch {
    return backendUnavailable();
  }

  const text = await upstream.text();
  if (!upstream.ok) {
    return new Response(text || null, {
      status: upstream.status,
      headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
    });
  }

  let session: unknown;
  try {
    session = JSON.parse(text) as unknown;
  } catch {
    return errorResponse(502, 'BAD_GATEWAY', 'Unexpected response from the API.');
  }
  if (!isBackendSession(session)) return errorResponse(502, 'BAD_GATEWAY', 'Unexpected response from the API.');

  const response = NextResponse.json({ admin: session.admin });
  setSessionCookies(response.headers, session);
  response.headers.set('cache-control', 'no-store');
  return response;
}

/** DELETE /api/session — logout: ends the backend session (its access tokens stop working at once) and clears the cookies. */
export async function DELETE(request: NextRequest) {
  if (isCrossSite(request)) return errorResponse(403, 'CROSS_SITE', 'Cross-site request refused.');

  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (refreshToken) await revokeSession(refreshToken);

  const response = NextResponse.json({ ok: true });
  clearSessionCookies(response.headers);
  response.headers.set('cache-control', 'no-store');
  return response;
}
