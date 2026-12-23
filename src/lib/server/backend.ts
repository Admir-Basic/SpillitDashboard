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

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** True when the `Origin` header names the host this request was addressed to (and its scheme, when known). */
function originMatchesHost(request: Request, origin: string): boolean {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false; // "null" (sandboxed/opaque origin) or garbage
  }
  // Behind a reverse proxy the public host/scheme arrive in the forwarded headers.
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '').split(',')[0].trim();
  if (!host || url.host.toLowerCase() !== host.toLowerCase()) return false;
  const proto = (request.headers.get('x-forwarded-proto') ?? '').split(',')[0].trim();
  return !proto || url.protocol === `${proto}:`;
}

/**
 * CSRF guard on top of `SameSite=Strict`.
 * - Safe methods (GET/HEAD/OPTIONS): refuse only requests a browser marks as cross-site.
 * - Mutating methods: the request must come from the dashboard's own origin — `Sec-Fetch-Site: same-origin`,
 *   or (browsers without fetch metadata) an `Origin` equal to the host being addressed. Same-site but
 *   cross-origin requests (a sibling subdomain still gets the `SameSite=Strict` cookies) are refused, and so
 *   are mutating requests carrying neither header: every browser sends `Origin` on them, and the dashboard
 *   UI is the only intended client.
 */
export function isCrossSite(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (SAFE_METHODS.has(request.method.toUpperCase())) return site === 'cross-site';
  const origin = request.headers.get('origin');
  if (site) return site !== 'same-origin' || (origin !== null && !originMatchesHost(request, origin));
  return origin === null || !originMatchesHost(request, origin);
}
