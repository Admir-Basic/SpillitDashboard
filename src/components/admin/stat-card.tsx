import { ArrowDownRight, ArrowRight, ArrowUpRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { Skeleton } from '@/components/ui/skeleton';
import { formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

type Accent = 'primary' | 'accent' | 'pink' | 'sky' | 'sun';

const iconTones: Record<Accent, string> = {
  primary: 'bg-primary-soft text-primary-text',
  accent: 'bg-accent-soft text-accent-text',
  pink: 'bg-pink-soft text-pink-text',
  sky: 'bg-sky-soft text-sky-text',
  sun: 'bg-sun-soft text-sun-text',
};

type StatCardProps = {
  label: string;
  /** Pre-formatted value (`<Num>`, `<Money>`, or a string). */
  value: ReactNode;
  /** Change as a ratio: 0.12 = +12 %. */
  delta?: number | null;
  /** e.g. "vs previous 7 days". */
  deltaLabel?: string;
  /** Lower is better (refunds, open tickets): a rise is shown as bad. */
  invertDelta?: boolean;
  hint?: ReactNode;
  icon?: LucideIcon;
  accent?: Accent;
  loading?: boolean;
  className?: string;
};

/** KPI tile: label, big number, optional delta chip (icon + sign, never color alone). */
export function StatCard({
  label,
  value,
  delta,
  deltaLabel,
  invertDelta,
  hint,
  icon: Icon,
  accent = 'primary',
  loading,
  className,
}: StatCardProps) {
  const hasDelta = delta !== undefined && delta !== null && Number.isFinite(delta);
  const direction = !hasDelta || delta === 0 ? 'flat' : delta > 0 ? 'up' : 'down';
  const good = direction === 'flat' ? null : (direction === 'up') !== Boolean(invertDelta);
  const DeltaIcon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : ArrowRight;

  return (
    <div className={cn('flex flex-col gap-3 rounded-card border border-border bg-surface p-5', className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-text-muted">{label}</p>
        {Icon ? (
          <span className={cn('flex size-8 items-center justify-center rounded-full', iconTones[accent])}>
            <Icon className="size-4" aria-hidden />
          </span>
        ) : null}
      </div>

      {loading ? (
        <Skeleton className="h-9 w-28 rounded-input" />
      ) : (
        <p className="font-display text-3xl font-extrabold tracking-tight tabular-nums">{value}</p>
      )}

      {(hasDelta || hint) && !loading ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
          {hasDelta ? (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-pill px-1.5 py-0.5 font-semibold tabular-nums',
                good === null && 'bg-surface-alt text-text-muted',
                good === true && 'bg-accent-soft text-accent-text',
                good === false && 'bg-danger-soft text-danger',
              )}
            >
              <DeltaIcon className="size-3.5" aria-hidden />
              {delta > 0 ? '+' : ''}
              {formatPercent(delta)}
            </span>
          ) : null}
          {hasDelta && deltaLabel ? <span>{deltaLabel}</span> : null}
          {hint ? <span>{hint}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
