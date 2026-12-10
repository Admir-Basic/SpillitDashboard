'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, LogOut, ShieldCheck, ShieldOff, UserRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdmin } from '@/hooks/use-admin';
import { RoleBadge } from './status-badge';

export async function signOut() {
  try {
    await fetch('/api/session', { method: 'DELETE', credentials: 'same-origin' });
  } finally {
    // Full reload: drops every cached query and lets proxy.ts route to /login.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional full reload: drops all cached admin data
    window.location.assign('/login');
  }
}

export function Topbar() {
  const { admin } = useAdmin();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    queryClient.cancelQueries().catch(() => undefined);
    try {
      await signOut();
    } catch {
      setSigningOut(false);
      toast.error('Could not sign out. Try again.');
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-end gap-3 border-b border-border bg-bg/85 px-8 backdrop-blur">
      {admin ? (
        <>
          {!admin.totpEnabled ? (
            <button
              type="button"
              onClick={() => router.push('/account')}
              className="hidden items-center gap-1.5 rounded-pill bg-sun-soft px-3 py-1 text-xs font-semibold text-sun-text md:inline-flex"
            >
              <ShieldOff className="size-3.5" aria-hidden />
              2FA is off
            </button>
          ) : null}
          <RoleBadge role={admin.role} />
          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex items-center gap-2 rounded-pill py-1 pr-2 pl-1 text-sm font-medium text-text transition-colors outline-none hover:bg-surface-alt focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-surface-alt"
              aria-label="Account menu"
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-primary font-display font-bold text-on-dark uppercase">
                {admin.email.charAt(0)}
              </span>
              <span className="max-w-56 truncate">{admin.email}</span>
              <ChevronDown className="size-4 text-text-muted" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="flex items-center gap-1.5">
                  {admin.totpEnabled ? (
                    <ShieldCheck className="size-3.5 text-accent-text" aria-hidden />
                  ) : (
                    <ShieldOff className="size-3.5 text-sun-text" aria-hidden />
                  )}
                  {admin.totpEnabled ? '2FA enabled' : '2FA not enabled'}
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push('/account')}>
                <UserRound aria-hidden />
                Account & security
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" disabled={signingOut} onClick={handleSignOut}>
                <LogOut aria-hidden />
                {signingOut ? 'Signing out…' : 'Sign out'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      ) : (
        <>
          <Skeleton className="h-6 w-16 rounded-pill" />
          <Skeleton className="h-9 w-48 rounded-pill" />
        </>
      )}
    </header>
  );
}
