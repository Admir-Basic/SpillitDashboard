import { NextResponse, type NextRequest } from 'next/server';

import { SESSION_COOKIE } from '@/lib/session';
import {
  API_URL,
  BACKEND_TIMEOUT_MS,
  backendUnavailable,
  errorResponse,
  forwardedFor,
  isCrossSite,
} from '@/lib/server/backend';

type LoginBody = { email?: unknown; password?: unknown; totp?: unknown };
type BackendSession = { accessToken: string; expiresAt: string; admin: unknown };

/**
 * POST /api/session — admin login.
 * Forwards `{ email, password, totp? }` to `POST /v1/admin/auth/login`; on success stores the
 * access token in the httpOnly `sp_admin` cookie and returns only `{ admin }` (never the token).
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

  let session: BackendSession;
  try {
    session = JSON.parse(text) as BackendSession;
  } catch {
    return errorResponse(502, 'BAD_GATEWAY', 'Unexpected response from the API.');
  }
  if (!session.accessToken) return errorResponse(502, 'BAD_GATEWAY', 'Unexpected response from the API.');

  const expires = new Date(session.expiresAt);
  const response = NextResponse.json({ admin: session.admin });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: session.accessToken,
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    ...(Number.isNaN(expires.getTime()) ? {} : { expires }),
  });
  response.headers.set('cache-control', 'no-store');
  return response;
}

/** DELETE /api/session — logout (clears the cookie; the backend token simply expires). */
export async function DELETE(request: NextRequest) {
  if (isCrossSite(request)) return errorResponse(403, 'CROSS_SITE', 'Cross-site request refused.');

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: '',
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
