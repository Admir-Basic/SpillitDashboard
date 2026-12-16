import { NextResponse, type NextRequest } from 'next/server';

import { HOME_PATH, LOGIN_PATH, REFRESH_COOKIE, SESSION_COOKIE, loginUrl, safeNextPath } from '@/lib/session';

/**
 * Route protection (Next 16 `proxy.ts`, formerly `middleware.ts`).
 * Only checks that a session cookie exists (the access token, or the refresh token once the short-lived
 * access cookie has expired) — the backend validates the token on every `/api/backend/*` call, which renews
 * an expired access token and clears both cookies when the session is over (see the catch-all route handler).
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = Boolean(request.cookies.get(SESSION_COOKIE)?.value || request.cookies.get(REFRESH_COOKIE)?.value);
  const onLogin = pathname === LOGIN_PATH;

  if (onLogin) {
    if (!signedIn) return NextResponse.next();
    const next = safeNextPath(request.nextUrl.searchParams.get('next'));
    return NextResponse.redirect(new URL(next, request.url));
  }

  if (!signedIn) {
    const target = pathname === '/' ? HOME_PATH : `${pathname}${search}`;
    return NextResponse.redirect(new URL(loginUrl(target), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Everything except API routes, Next internals and static files (anything with an extension).
    '/((?!api/|_next/static|_next/image|.*\\.[\\w]+$).*)',
  ],
};
