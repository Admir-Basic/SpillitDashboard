import type { ReactNode } from 'react';

import { ROLE_LABELS, type AdminRole } from '@/lib/admin';
import { cn } from '@/lib/utils';

/**
 * Colored status chip (PLAN.md §12.4: statuses are colored chips). Soft fill + AA `*-text` color,
 * so it reads in both themes. Pick the tone by meaning, not by looks:
 * success = lime, info = sky, warning = sun, danger = red, pink = attention/18+, primary = selected.
 */
export type BadgeTone = 'neutral' | 'primary' | 'success' | 'info' | 'warning' | 'danger' | 'pink';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-surface-alt text-text-muted',
  primary: 'bg-primary-soft text-primary-text',
  success: 'bg-accent-soft text-accent-text',
  info: 'bg-sky-soft text-sky-text',
  warning: 'bg-sun-soft text-sun-text',
  danger: 'bg-danger-soft text-danger',
  pink: 'bg-pink-soft text-pink-text',
};

const dotClasses: Record<BadgeTone, string> = {
  neutral: 'bg-text-muted',
  primary: 'bg-primary-text',
  success: 'bg-accent-text',
  info: 'bg-sky-text',
  warning: 'bg-sun-text',
  danger: 'bg-danger',
  pink: 'bg-pink-text',
};

type StatusBadgeProps = {
  tone?: BadgeTone;
  /** Leading dot — use for live states (active, open, pending). */
  dot?: boolean;
  className?: string;
  children: ReactNode;
};

export function StatusBadge({ tone = 'neutral', dot, className, children }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-pill px-2.5 text-xs font-semibold whitespace-nowrap',
        toneClasses[tone],
        className,
      )}
    >
      {dot ? <span aria-hidden className={cn('size-1.5 rounded-full', dotClasses[tone])} /> : null}
      {children}
    </span>
  );
}

const roleTones: Record<AdminRole, BadgeTone> = {
  OWNER: 'pink',
  ADMIN: 'primary',
  CONTENT: 'success',
  SUPPORT: 'info',
};

export function RoleBadge({ role, className }: { role: AdminRole; className?: string }) {
  return (
    <StatusBadge tone={roleTones[role]} className={className}>
      {ROLE_LABELS[role]}
    </StatusBadge>
  );
}

/**
 * Map a backend status string to a tone. Unknown statuses fall back to neutral — pass `tones`
 * to override per table (e.g. `{ OPEN: 'pink' }`).
 */
const defaultStatusTones: Record<string, BadgeTone> = {
  active: 'success',
  enabled: 'success',
  completed: 'success',
  resolved: 'success',
  paid: 'success',
  open: 'pink',
  pending: 'warning',
  waiting: 'warning',
  scheduled: 'info',
  sent: 'info',
  banned: 'danger',
  refunded: 'danger',
  failed: 'danger',
  deleted: 'neutral',
  disabled: 'neutral',
  closed: 'neutral',
  draft: 'neutral',
};

export function StatusValueBadge({
  status,
  tones,
  label,
  dot = true,
}: {
  status: string;
  tones?: Record<string, BadgeTone>;
  label?: string;
  dot?: boolean;
}) {
  const tone = tones?.[status] ?? defaultStatusTones[status.toLowerCase()] ?? 'neutral';
  const text = label ?? status.charAt(0).toUpperCase() + status.slice(1).toLowerCase().replace(/_/g, ' ');
  return (
    <StatusBadge tone={tone} dot={dot}>
      {text}
    </StatusBadge>
  );
}
