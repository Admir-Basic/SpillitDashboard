import { Suspense, type ReactNode } from 'react';

import { AdminGate } from '@/components/admin/admin-gate';
import { Sidebar } from '@/components/admin/sidebar';
import { Topbar } from '@/components/admin/topbar';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Admin shell. Static (prerendered) — the session is read client-side via `useAdmin()`
 * (`/api/backend/admin/me`); `proxy.ts` already redirected visitors without a session cookie.
 * Sidebar and AdminGate read `usePathname()`, so they sit inside <Suspense> (Next 16 + cacheComponents
 * can't prerender dynamic routes like /users/[id] otherwise).
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <Suspense fallback={<aside className="sticky top-0 h-screen w-60 shrink-0 border-r border-sidebar-border bg-sidebar" />}>
        <Sidebar />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 px-8 py-8">
          <Suspense fallback={<ShellFallback />}>
            <AdminGate>{children}</AdminGate>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function ShellFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}
