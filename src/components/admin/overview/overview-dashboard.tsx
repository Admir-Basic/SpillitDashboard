'use client';

import { keepPreviousData } from '@tanstack/react-query';
import {
  Activity,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  DollarSign,
  LifeBuoy,
  MessageSquareText,
  RefreshCw,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { useAdminStatsOverview } from '@/api/generated/endpoints/admin-stats/admin-stats';
import { ChartCard } from '@/components/admin/chart-card';
import { DateTime, Money, Num } from '@/components/admin/format';
import { StatCard } from '@/components/admin/stat-card';
import { ErrorState } from '@/components/admin/states';
import { Button } from '@/components/ui/button';
import { useAdmin } from '@/hooks/use-admin';
import { formatMoney, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';
import { RetentionTable } from './retention-table';

const PERIODS = [7, 30, 90] as const;
type Period = (typeof PERIODS)[number];

const moneyAxis = (value: number) => formatMoney(value, { compact: value >= 1000 });

export function OverviewDashboard() {
  const [days, setDays] = useState<Period>(30);
  const { can } = useAdmin();
  const finance = can(['ADMIN']);
  const query = useAdminStatsOverview({ days }, { query: { placeholderData: keepPreviousData } });
  const data = query.data;
  const totals = data?.totals;
  const loading = query.isPending;
  // Spread into plain objects: ChartCard takes index-signature rows, generated interfaces have none.
  const series = useMemo(() => data?.series.map((d) => ({ ...d })), [data]);
  const showRevenue = finance && (totals?.revenueTodayUsd !== null || loading);

  if (query.isError && !data) {
    return (
      <ErrorState
        title="Couldn't load the overview"
        error={query.error}
        action={<Button variant="outline" onClick={() => query.refetch()}>Try again</Button>}
        className="rounded-card border border-border bg-surface"
      />
    );
  }

  const periodControl = (
    <div role="radiogroup" aria-label="Chart period" className="inline-flex rounded-pill bg-surface-alt p-1">
      {PERIODS.map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={days === p}
          onClick={() => setDays(p)}
          className={cn(
            'rounded-pill px-3 py-1 text-xs font-semibold text-text-muted transition-colors outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-ring',
            days === p && 'bg-primary text-on-dark hover:text-on-dark',
          )}
        >
          {p} days
        </button>
      ))}
    </div>
  );

  const dauShare = totals && totals.mau > 0 ? totals.dau / totals.mau : null;

  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Key metrics" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
          <span>
            {data ? (
              <>
                Updated <DateTime value={data.generatedAt} /> · &ldquo;today&rdquo; is the UTC day
              </>
            ) : (
              ' '
            )}
          </span>
          <Button variant="ghost" size="sm" onClick={() => query.refetch()} disabled={query.isFetching}>
            <RefreshCw className={cn(query.isFetching && 'animate-spin')} aria-hidden />
            Refresh
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
          <StatCard label="Users" icon={Users} accent="primary" loading={loading} value={<Num value={totals?.users} />} hint="not deleted" />
          <StatCard
            label="DAU"
            icon={Activity}
            accent="accent"
            loading={loading}
            value={<Num value={totals?.dau} />}
            hint={dauShare !== null ? `${formatPercent(dauShare)} of MAU` : 'seen in the last 24 h'}
          />
          <StatCard label="WAU" icon={CalendarRange} accent="sky" loading={loading} value={<Num value={totals?.wau} />} hint="last 7 days" />
          <StatCard label="MAU" icon={CalendarDays} accent="pink" loading={loading} value={<Num value={totals?.mau} />} hint="last 30 days" />
          <StatCard label="New today" icon={UserPlus} accent="sun" loading={loading} value={<Num value={totals?.newUsersToday} />} hint="registrations" />
          <StatCard
            label="Active groups"
            icon={UsersRound}
            accent="primary"
            loading={loading}
            value={<Num value={totals?.activeGroups} />}
            hint="≥ 1 answer in 7 days"
          />
          <StatCard
            label="Answers today"
            icon={MessageSquareText}
            accent="accent"
            loading={loading}
            value={<Num value={totals?.answersToday} />}
          />
          <StatCard
            label="Open tickets"
            icon={LifeBuoy}
            accent="pink"
            loading={loading}
            value={<Num value={totals?.openTickets} />}
            hint="support inbox"
          />
          {showRevenue ? (
            <>
              <StatCard
                label="Revenue today"
                icon={DollarSign}
                accent="sun"
                loading={loading}
                value={<Money amount={totals?.revenueTodayUsd} />}
                hint="gross, USD"
              />
              <StatCard
                label="Revenue 30 days"
                icon={Wallet}
                accent="sky"
                loading={loading}
                value={<Money amount={totals?.revenue30dUsd} />}
                hint="gross, USD"
              />
            </>
          ) : null}
        </div>
      </section>

      <section aria-label="Trends" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            <CalendarCheck className="size-5 text-text-muted" aria-hidden />
            Daily trends
          </h2>
          {periodControl}
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard
            title="Registrations"
            description="New accounts per day"
            type="bar"
            data={series}
            xKey="date"
            series={[{ key: 'registrations', label: 'Registrations' }]}
            loading={loading}
          />
          <ChartCard
            title="Answers"
            description="Votes cast per day"
            type="area"
            data={series}
            xKey="date"
            series={[{ key: 'answers', label: 'Answers', color: 'var(--chart-2)' }]}
            loading={loading}
          />
          <ChartCard
            title="Active users"
            description="Users who opened the app that day"
            type="line"
            data={series}
            xKey="date"
            series={[{ key: 'activeUsers', label: 'Active users', color: 'var(--chart-3)' }]}
            loading={loading}
          />
          {showRevenue ? (
            <ChartCard
              title="Revenue"
              description="Gross store revenue per day (USD)"
              type="area"
              data={series}
              xKey="date"
              series={[{ key: 'revenueUsd', label: 'Revenue', color: 'var(--chart-4)' }]}
              valueFormatter={moneyAxis}
              loading={loading}
            />
          ) : null}
        </div>
      </section>

      <RetentionTable cohorts={data?.retention} loading={loading} />
    </div>
  );
}
