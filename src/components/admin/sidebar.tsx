'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Skeleton } from '@/components/ui/skeleton';
import { useAdmin } from '@/hooks/use-admin';
import { cn } from '@/lib/utils';
import { visibleNavItems } from './nav';

export function Sidebar() {
  const pathname = usePathname();
  const { admin } = useAdmin();
  const items = admin ? visibleNavItems(admin) : null;

  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col gap-6 border-r border-sidebar-border bg-sidebar px-3 py-5">
      <Link href="/overview" className="flex items-center gap-2 px-3">
        <span className="font-display text-2xl font-extrabold tracking-tight text-highlight">Spillit</span>
        <span className="rounded-pill bg-surface-alt px-2 py-0.5 text-xs font-medium text-text-muted">admin</span>
      </Link>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {items
          ? items.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-pill px-3 py-2 text-sm font-medium text-text-muted transition-colors',
                    'hover:bg-sidebar-accent hover:text-text',
                    active && 'bg-primary text-on-dark hover:bg-primary hover:text-on-dark',
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </Link>
              );
            })
          : Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="mx-1 h-9 rounded-pill" />)}
      </nav>

      <p className="px-3 text-xs text-text-muted">Internal tool · handle user data with care</p>
    </aside>
  );
}
