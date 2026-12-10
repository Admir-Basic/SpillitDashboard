'use client';

import { Lock } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { isApiError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdmin } from '@/hooks/use-admin';
import { ROLE_LABELS } from '@/lib/admin';
import { canAccessPath } from './nav';
import { ErrorState } from './states';

/**
 * Wraps every (admin) page. The page renders right away (static shell → instant navigation; pages
 * show their own loading states) and is swapped for an error / no-access state once `/admin/me`
 * says so. A 401 shows a skeleton while the API client redirects to /login.
 * Role checks here are UX only — the backend enforces roles on every endpoint.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { admin, error, refetch } = useAdmin();

  if (isApiError(error) && error.status === 401) {
    return (
      <div className="flex flex-col gap-6" aria-busy>
        <Skeleton className="h-9 w-64 rounded-input" />
        <Skeleton className="h-4 w-96 rounded-input" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-28 rounded-card" />
          <Skeleton className="h-28 rounded-card" />
          <Skeleton className="h-28 rounded-card" />
        </div>
      </div>
    );
  }

  if (!admin && error) {
    return (
      <ErrorState
        title="Couldn't load your admin profile"
        error={error}
        action={<Button onClick={() => refetch()}>Try again</Button>}
      />
    );
  }

  if (admin && !canAccessPath(admin, pathname)) {
    return (
      <div className="mx-auto mt-16 flex max-w-md flex-col items-center gap-4 rounded-card bg-surface p-8 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-sun-soft text-sun-text">
          <Lock className="size-5" aria-hidden />
        </span>
        <h1 className="font-display text-2xl font-extrabold">No access</h1>
        <p className="text-sm text-text-muted">
          The {ROLE_LABELS[admin.role]} role can&apos;t open this page. Ask an owner if you need it.
        </p>
        <Button nativeButton={false} render={<Link href="/overview" />}>Back to overview</Button>
      </div>
    );
  }

  return children;
}
