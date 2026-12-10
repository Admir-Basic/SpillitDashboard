/**
 * Server-only helpers for talking to spillit-backend from route handlers.
 * `API_URL` is a server env var (no NEXT_PUBLIC_ prefix) so it never reaches the browser.
 */

export const API_URL = (process.env.API_URL || 'http://localhost:4000').replace(/\/+$/, '');

export const BACKEND_TIMEOUT_MS = 30_000;

/** Backend error body shape: `{ statusCode, code, message }`. */
export type BackendErrorBody = { statusCode: number; code: string; message: string };

export function errorResponse(statusCode: number, code: string, message: string): Response {
  return Response.json({ statusCode, code, message } satisfies BackendErrorBody, { status: statusCode });
}

export function backendUnavailable(): Response {
  return errorResponse(502, 'BACKEND_UNAVAILABLE', 'The Spillit API is not reachable.');
}

/** Forward the browser IP so backend rate limits are per client, not per dashboard server. */
export function forwardedFor(request: Request): string | undefined {
  const header = request.headers.get('x-forwarded-for');
  if (header) return header;
  return request.headers.get('x-real-ip') ?? undefined;
}

/**
 * CSRF guard on top of `SameSite=Strict`: refuse requests a browser marks as cross-site.
 * (Non-browser clients don't send Sec-Fetch-Site and have no cookie to abuse anyway.)
 */
export function isCrossSite(request: Request): boolean {
  return request.headers.get('sec-fetch-site') === 'cross-site';
}
