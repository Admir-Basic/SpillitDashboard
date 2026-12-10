import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Skeleton } from '@/components/ui/skeleton';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      {/* Neon glow backdrop (PLAN.md §12.1 "night party") */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
        <div className="absolute right-[10%] bottom-[-120px] size-[360px] rounded-full bg-pink/15 blur-3xl" />
        <div className="absolute bottom-[10%] left-[8%] size-[220px] rounded-full bg-accent/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <span className="font-display text-4xl font-extrabold tracking-tight text-highlight">Spillit</span>
          <span className="rounded-pill bg-surface-alt px-3 py-1 text-xs font-medium text-text-muted">admin dashboard</span>
        </div>
        <div className="rounded-card border border-border bg-surface p-6 shadow-2xl shadow-primary/10">
          <Suspense fallback={<LoginSkeleton />}>
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-xs text-text-muted">Internal tool. Access is logged.</p>
      </div>
    </main>
  );
}

function LoginSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-7 w-32 rounded-input" />
      <Skeleton className="h-10 w-full rounded-input" />
      <Skeleton className="h-10 w-full rounded-input" />
      <Skeleton className="h-10 w-full rounded-pill" />
    </div>
  );
}
