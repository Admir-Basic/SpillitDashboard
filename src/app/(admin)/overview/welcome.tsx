'use client';

import { ArrowRight, ShieldAlert } from 'lucide-react';
import Link from 'next/link';

import { RoleBadge } from '@/components/admin/status-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdmin } from '@/hooks/use-admin';
import { ROLE_DESCRIPTIONS } from '@/lib/admin';

/** Compact role-aware greeting + 2FA nudge above the KPIs. */
export function Welcome() {
  const { admin } = useAdmin();
  if (!admin) return <Skeleton className="h-14 rounded-card" />;
  const name = admin.email.split('@')[0];

  return (
    <div className="flex flex-col gap-3">
      <section className="relative flex flex-wrap items-center gap-x-3 gap-y-2 overflow-hidden rounded-card bg-linear-to-r from-primary to-primary-deep px-5 py-3.5 text-sm text-on-dark">
        <div aria-hidden className="pointer-events-none absolute -top-10 right-0 size-40 rounded-full bg-pink/30 blur-3xl" />
        <span className="relative font-display text-base font-bold">Hey {name} 👋</span>
        <RoleBadge role={admin.role} className="relative bg-on-dark text-on-light" />
        <span className="relative opacity-90">{ROLE_DESCRIPTIONS[admin.role]}</span>
      </section>

      {!admin.totpEnabled ? (
        <Link
          href="/account"
          className="flex items-center gap-2.5 rounded-card border border-border bg-sun-soft px-4 py-2.5 text-sm text-sun-text transition-colors hover:border-sun"
        >
          <ShieldAlert className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            <strong className="font-semibold">Two-factor authentication is off.</strong> Turn it on in Account &amp; security.
          </span>
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
