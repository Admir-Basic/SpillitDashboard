'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { ArrowDownToLine, ArrowUpFromLine, Coins, PiggyBank, Scale, Users } from 'lucide-react';
import Link from 'next/link';

import { useAdminStatsEconomy } from '@/api/generated/endpoints/admin-stats/admin-stats';
import type { AdminCoinReason, AdminEconomyStatsAi, AdminEconomyStatsByReasonItem, AdminEconomyStatsTopEarnersItem } from '@/api/generated/model';
import { ChartCard } from '@/components/admin/chart-card';
import { Num } from '@/components/admin/format';
import { StatCard } from '@/components/admin/stat-card';
import { EmptyState, ErrorState } from '@/components/admin/states';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatNumber } from '@/lib/format';
import type { Period } from './period';
import { humanize, Panel } from './shared';

/** Exhaustive over the ledger reasons, so a new backend reason fails typecheck instead of showing a raw code. */
const REASON_LABELS: Record<AdminCoinReason, string> = {
  FIRST_ANSWER_OF_DAY: 'First answer of the day',
  ANSWER: 'Answers',
  REWARDED_AD: 'Rewarded ads',
  REFERRAL: 'Referrals',
  STREAK_BONUS: 'Streak bonus',
  PROMO_CODE: 'Promo codes',
  IAP_PURCHASE: 'Store purchases',
  IAP_REFUND: 'Store refunds',
  CUSTOM_QUESTION: 'Custom questions',
  PACK_UNLOCK: 'Pack unlocks',
  STREAK_SAVE: 'Streak saves',
  ADMIN_ADJUSTMENT: 'Admin adjustments',
  PREDICTION: 'Outcome predictions',
  PHOTO_WIN: 'Photo challenge wins',
  AI_QUESTIONS: 'AI questions',
};

export function EconomyTab({ period }: { period: Period }) {
  const query = useAdminStatsEconomy({ from: period.from, to: period.to }, { query: { placeholderData: keepPreviousData } });
  const stats = query.data;
  const loading = query.isPending;

  if (query.isError && !stats) {
    return <ErrorState error={query.error} action={<Button variant="outline" onClick={() => query.refetch()}>Try again</Button>} />;
  }

  const adViews = stats?.rewardedAds.reduce((sum, d) => sum + d.views, 0);
  const adCoins = stats?.rewardedAds.reduce((sum, d) => sum + d.coins, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Coins issued" value={<Num value={stats?.totals.issued} />} hint="Earned, bought or granted" icon={ArrowDownToLine} accent="accent" loading={loading} />
        <StatCard label="Coins spent" value={<Num value={stats?.totals.spent} />} hint="Packs, questions, streak saves, refunds" icon={ArrowUpFromLine} accent="pink" loading={loading} />
        <StatCard
          label="Net change"
          value={stats ? `${stats.totals.net > 0 ? '+' : ''}${formatNumber(stats.totals.net)}` : '—'}
          hint="Issued − spent in the period"
          icon={Scale}
          accent="sky"
          loading={loading}
        />
        <StatCard
          label="Average balance"
          value={<Num value={stats ? Math.round(stats.balances.average) : undefined} />}
          hint="Across all users (now)"
          icon={PiggyBank}
          accent="sun"
          loading={loading}
        />
        <StatCard label="Coins in circulation" value={<Num value={stats?.balances.total} />} hint="Sum of all balances (now)" icon={Coins} accent="sun" loading={loading} />
        <StatCard label="Users with coins" value={<Num value={stats?.balances.usersWithCoins} />} icon={Users} loading={loading} />
      </div>

      {stats?.ai ? <AiQuestionsCard ai={stats.ai} /> : null}

      <Panel title="Issued vs spent by reason" description="Ledger totals per reason in the period (spent = coins taken away).">
        <ReasonTable rows={stats?.byReason} loading={loading} />
      </Panel>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_minmax(0,420px)]">
        <ChartCard
          title="Rewarded ads per day"
          description={
            stats ? `${formatNumber(adViews)} views · ${formatNumber(adCoins)} coins paid out in the period.` : 'Completed rewarded videos (verified by AdMob SSV).'
          }
          type="bar"
          data={stats?.rewardedAds.map((d) => ({ ...d }))}
          xKey="date"
          series={[{ key: 'views', label: 'Views', color: 'var(--chart-3)' }]}
          loading={loading}
          emptyMessage="No rewarded ads were watched in this period."
        />
        <Panel title="Top earners" description="Most coins earned all-time (not limited to the period).">
          <TopEarners rows={stats?.topEarners} loading={loading} />
        </Panel>
      </div>
    </div>
  );
}

function ReasonTable({ rows, loading }: { rows: AdminEconomyStatsByReasonItem[] | undefined; loading: boolean }) {
  if (loading) return <Skeleton className="h-64 rounded-input" />;
  const visible = (rows ?? []).filter((r) => r.issued > 0 || r.spent > 0 || r.transactions > 0);
  if (visible.length === 0) return <EmptyState title="No coin movements" description="Nothing happened in the ledger in this period." className="py-6" />;
  const max = Math.max(...visible.map((r) => Math.max(r.issued, r.spent)), 1);
  const sorted = [...visible].sort((a, b) => b.issued + b.spent - (a.issued + a.spent));

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="text-left text-xs font-semibold tracking-wide text-text-muted uppercase">
          <tr className="border-b border-border">
            <th className="py-2 pr-3 font-semibold">Reason</th>
            <th className="px-3 py-2 font-semibold">Flow</th>
            <th className="px-3 py-2 text-right font-semibold">Issued</th>
            <th className="px-3 py-2 text-right font-semibold">Spent</th>
            <th className="py-2 pl-3 text-right font-semibold">Transactions</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.reason} className="border-b border-border last:border-0">
              <td className="py-2.5 pr-3 font-medium">{REASON_LABELS[r.reason] ?? humanize(r.reason)}</td>
              <td className="w-[40%] px-3 py-2.5">
                <div className="flex flex-col gap-1">
                  {r.issued > 0 ? (
                    <div className="h-2 rounded-pill bg-chart-1" style={{ width: `${Math.max((r.issued / max) * 100, 2)}%` }} title={`Issued ${formatNumber(r.issued)}`} />
                  ) : null}
                  {r.spent > 0 ? (
                    <div className="h-2 rounded-pill bg-chart-2" style={{ width: `${Math.max((r.spent / max) * 100, 2)}%` }} title={`Spent ${formatNumber(r.spent)}`} />
                  ) : null}
                </div>
              </td>
              <td className="px-3 py-2.5 text-right">{r.issued > 0 ? <Num value={r.issued} className="text-accent-text" /> : <span className="text-text-muted">—</span>}</td>
              <td className="px-3 py-2.5 text-right">{r.spent > 0 ? <Num value={r.spent} className="text-pink-text" /> : <span className="text-text-muted">—</span>}</td>
              <td className="py-2.5 pl-3 text-right text-text-muted">
                <Num value={r.transactions} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-3 flex gap-4 text-xs text-text-muted" aria-label="Legend">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-full bg-chart-1" /> Issued
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-full bg-chart-2" /> Spent
        </li>
      </ul>
    </div>
  );
}

/** AI question generations in the period (PLAN §3.15) — only when the backend sends `ai`. */
function AiQuestionsCard({ ai }: { ai: AdminEconomyStatsAi }) {
  const items: { label: string; value: number; className?: string }[] = [
    { label: 'Generations', value: ai.generations },
    { label: 'OK', value: ai.ok, className: 'text-accent-text' },
    { label: 'Failed', value: ai.failed, className: ai.failed > 0 ? 'text-danger' : undefined },
    { label: 'Rejected', value: ai.rejected, className: ai.rejected > 0 ? 'text-sun-text' : undefined },
    { label: 'Input tokens', value: ai.inputTokens },
    { label: 'Output tokens', value: ai.outputTokens },
  ];
  return (
    <Panel
      title="AI questions"
      description="Group AI question batches in the period: failed = provider error, rejected = fewer than 3 usable questions. Neither costs coins; spending is under “AI questions” below."
    >
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {items.map((item) => (
          <div key={item.label} className="flex flex-col gap-0.5">
            <dt className="text-xs text-text-muted">{item.label}</dt>
            <dd className="font-display text-xl font-bold">
              <Num value={item.value} className={item.className} />
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function TopEarners({
  rows,
  loading,
}: {
  rows: AdminEconomyStatsTopEarnersItem[] | undefined;
  loading: boolean;
}) {
  if (loading) return <Skeleton className="h-64 rounded-input" />;
  if (!rows || rows.length === 0) return <EmptyState title="No earners" className="py-6" />;
  return (
    <ol className="flex flex-col divide-y divide-border">
      {rows.map((row, index) => (
        <li key={row.userId} className="flex items-center gap-3 py-2.5">
          <span className="w-5 text-right text-xs font-semibold text-text-muted tabular-nums">{index + 1}</span>
          <div className="flex min-w-0 flex-1 flex-col">
            <Link href={`/users/${row.userId}`} className="truncate font-medium hover:text-highlight hover:underline">
              {row.displayName ?? 'Unnamed user'}
            </Link>
            <span className="text-xs text-text-muted">
              Balance <Num value={row.coinBalance} />
            </span>
          </div>
          {row.isPremium ? <StatusBadge tone="pink">Premium</StatusBadge> : null}
          <span className="font-display font-bold text-sun-text tabular-nums">
            +<Num value={row.totalCoinsEarned} />
          </span>
        </li>
      ))}
    </ol>
  );
}
