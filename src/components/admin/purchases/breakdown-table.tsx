'use client';

import type { ReactNode } from 'react';

import { Money, Num } from '@/components/admin/format';
import { EmptyState } from '@/components/admin/states';
import { Skeleton } from '@/components/ui/skeleton';
import { formatPercent } from '@/lib/format';

export type RevenueRow = {
  key: string;
  label: ReactNode;
  grossUsd: number;
  refundsUsd: number;
  netUsd: number;
  estimatedNetUsd: number;
  purchases: number;
  refunds: number;
};

/** Revenue split (by store / product type / country) with a share-of-gross bar. */
export function BreakdownTable({
  rows,
  loading,
  dimension,
  limit,
}: {
  rows: RevenueRow[] | undefined;
  loading?: boolean;
  dimension: string;
  /** Show only the top N rows (by gross), the rest folded into "Other". */
  limit?: number;
}) {
  if (loading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-8 rounded-input" />
        ))}
      </div>
    );
  }
  if (!rows || rows.length === 0) return <EmptyState title="No purchases" description="Nothing sold in this period." className="py-6" />;

  const sorted = [...rows].sort((a, b) => b.grossUsd - a.grossUsd);
  let shown = sorted;
  if (limit && sorted.length > limit) {
    const rest = sorted.slice(limit);
    shown = [
      ...sorted.slice(0, limit),
      rest.reduce<RevenueRow>(
        (acc, r) => ({
          ...acc,
          grossUsd: acc.grossUsd + r.grossUsd,
          refundsUsd: acc.refundsUsd + r.refundsUsd,
          netUsd: acc.netUsd + r.netUsd,
          estimatedNetUsd: acc.estimatedNetUsd + r.estimatedNetUsd,
          purchases: acc.purchases + r.purchases,
          refunds: acc.refunds + r.refunds,
        }),
        { key: '__other__', label: `Other (${rest.length})`, grossUsd: 0, refundsUsd: 0, netUsd: 0, estimatedNetUsd: 0, purchases: 0, refunds: 0 },
      ),
    ];
  }
  const totalGross = sorted.reduce((sum, r) => sum + r.grossUsd, 0);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="text-left text-xs font-semibold tracking-wide text-text-muted uppercase">
          <tr className="border-b border-border">
            <th className="py-2 pr-3 font-semibold">{dimension}</th>
            <th className="px-3 py-2 text-right font-semibold">Gross</th>
            <th className="px-3 py-2 text-right font-semibold">Refunds</th>
            <th className="px-3 py-2 text-right font-semibold">Net</th>
            <th className="px-3 py-2 text-right font-semibold">Est. net</th>
            <th className="py-2 pl-3 text-right font-semibold">Purchases</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => {
            const share = totalGross > 0 ? row.grossUsd / totalGross : 0;
            return (
              <tr key={row.key} className="border-b border-border last:border-0">
                <td className="py-2.5 pr-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="font-medium">{row.label}</span>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-full max-w-40 overflow-hidden rounded-pill bg-surface-alt">
                        <div className="h-full rounded-pill bg-primary" style={{ width: `${Math.max(share * 100, share > 0 ? 2 : 0)}%` }} />
                      </div>
                      <span className="text-xs text-text-muted tabular-nums">{formatPercent(share)}</span>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right">
                  <Money amount={row.grossUsd} />
                </td>
                <td className="px-3 py-2.5 text-right">
                  {row.refundsUsd > 0 ? (
                    <span className="text-danger">
                      −<Money amount={row.refundsUsd} />
                      <span className="ml-1 text-xs">({row.refunds})</span>
                    </span>
                  ) : (
                    <span className="text-text-muted">—</span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right font-semibold">
                  <Money amount={row.netUsd} />
                </td>
                <td className="px-3 py-2.5 text-right text-text-muted">
                  <Money amount={row.estimatedNetUsd} />
                </td>
                <td className="py-2.5 pl-3 text-right">
                  <Num value={row.purchases} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
