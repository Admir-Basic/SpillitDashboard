'use client';

import type { AdminRetentionCohort } from '@/api/generated/model';
import { Num } from '@/components/admin/format';
import { EmptyState } from '@/components/admin/states';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateUtc, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Heat buckets (share of the cohort that came back). Text stays readable: on-dark only on the strongest fill. */
function heatClass(value: number): string {
  if (value <= 0) return 'bg-surface-alt text-text-muted';
  if (value < 0.1) return 'bg-primary/10 text-text';
  if (value < 0.2) return 'bg-primary/25 text-text';
  if (value < 0.35) return 'bg-primary/40 text-text';
  if (value < 0.5) return 'bg-primary/60 text-text';
  return 'bg-primary text-on-dark';
}

function Cell({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <td className="p-1">
        <span
          className="flex h-10 items-center justify-center rounded-input border border-dashed border-border text-text-muted"
          title="Not enough time has passed for this cohort"
        >
          —
        </span>
      </td>
    );
  }
  return (
    <td className="p-1">
      <span className={cn('flex h-10 items-center justify-center rounded-input font-semibold tabular-nums', heatClass(value))}>
        {formatPercent(value)}
      </span>
    </td>
  );
}

export function RetentionTable({ cohorts, loading }: { cohorts: AdminRetentionCohort[] | undefined; loading?: boolean }) {
  return (
    <section className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-lg font-bold">Retention cohorts</h2>
          <p className="text-sm text-text-muted">
            Users grouped by registration week (Monday, UTC). D1 / D7 / D30 = share that came back 1, 7 and 30 days after
            signing up. &ldquo;—&rdquo; = too early to tell.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-text-muted" aria-hidden>
          <span>0%</span>
          {['bg-primary/10', 'bg-primary/25', 'bg-primary/40', 'bg-primary/60', 'bg-primary'].map((c) => (
            <span key={c} className={cn('size-4 rounded-sm', c)} />
          ))}
          <span>50%+</span>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-72 w-full rounded-input" />
      ) : !cohorts || cohorts.length === 0 ? (
        <EmptyState title="No cohorts yet" description="Retention shows up once users have registered." className="py-6" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold tracking-wide text-text-muted uppercase">
                <th className="px-2 py-2">Cohort week</th>
                <th className="px-2 py-2 text-right">Users</th>
                <th className="w-[18%] px-2 py-2 text-center">D1</th>
                <th className="w-[18%] px-2 py-2 text-center">D7</th>
                <th className="w-[18%] px-2 py-2 text-center">D30</th>
              </tr>
            </thead>
            <tbody>
              {[...cohorts].reverse().map((c) => (
                <tr key={c.week}>
                  <td className="px-2 py-1 whitespace-nowrap">{formatDateUtc(c.week)}</td>
                  <td className="px-2 py-1 text-right">
                    <Num value={c.size} />
                  </td>
                  {c.size === 0 ? (
                    <td colSpan={3} className="p-1 text-center text-xs text-text-muted">
                      No registrations this week
                    </td>
                  ) : (
                    <>
                      <Cell value={c.d1} />
                      <Cell value={c.d7} />
                      <Cell value={c.d30} />
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
