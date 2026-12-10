'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { Banknote, CircleDollarSign, Percent, ReceiptText, RotateCcw, ShoppingBag, UserRound, Users } from 'lucide-react';
import { useId, useMemo, useState } from 'react';

import { useAdminStatsPurchases } from '@/api/generated/endpoints/admin-stats/admin-stats';
import type { AdminPackUnlocks, AdminStatsPurchasesGranularity } from '@/api/generated/model';
import { ChartCard } from '@/components/admin/chart-card';
import { Money, Num } from '@/components/admin/format';
import { StatCard } from '@/components/admin/stat-card';
import { EmptyState, ErrorState } from '@/components/admin/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { formatDateUtc, formatMoney, formatNumber, formatPercent } from '@/lib/format';
import { BreakdownTable } from './breakdown-table';
import type { Period } from './period';
import { countryLabel, OptionSelect, Panel, PRODUCT_TYPE_LABELS, STORE_LABELS } from './shared';

const GRANULARITIES: { value: AdminStatsPurchasesGranularity; label: string }[] = [
  { value: 'day', label: 'By day' },
  { value: 'week', label: 'By week' },
  { value: 'month', label: 'By month' },
];

/** Axis/tooltip money: exact under $1k, compact above (keeps the Y axis narrow). */
export function chartMoney(value: number): string {
  return Math.abs(value) >= 1000 ? formatMoney(value, { compact: true }) : formatMoney(value);
}

function periodFormatter(granularity: AdminStatsPurchasesGranularity) {
  return (value: unknown) => {
    if (typeof value !== 'string') return String(value ?? '');
    const date = formatDateUtc(value); // 01 Dec 2026
    if (granularity === 'month') return date.slice(3); // Dec 2026
    if (granularity === 'week') return `Wk ${date.slice(0, 6)}`;
    return date.slice(0, 6);
  };
}

export function RevenueTab({ period }: { period: Period }) {
  const feeId = useId();
  const [granularity, setGranularity] = useState<AdminStatsPurchasesGranularity>('day');
  const [feeInput, setFeeInput] = useState('15');
  const debouncedFee = useDebouncedValue(feeInput, 400);
  const feePercent = Number(debouncedFee);
  const feeValid = debouncedFee !== '' && Number.isFinite(feePercent) && feePercent >= 0 && feePercent <= 50;
  const fee = feeValid ? feePercent / 100 : 0.15;

  const query = useAdminStatsPurchases(
    { from: period.from, to: period.to, granularity, fee },
    { query: { placeholderData: keepPreviousData } },
  );
  const stats = query.data;
  const loading = query.isPending;
  const summary = stats?.summary;

  // Spread into plain object literals: ChartCard takes index-signature rows, generated interfaces aren't.
  const byPeriod = useMemo(() => stats?.byPeriod.map((d) => ({ ...d })), [stats?.byPeriod]);

  const packChart = useMemo(
    () =>
      (stats?.packs ?? [])
        .filter((p) => p.total > 0)
        .sort((a, b) => b.total - a.total)
        .slice(0, 12)
        .map((p) => ({ label: `${p.emoji ?? '📦'} ${p.name}`, ...p.byPaidWith })),
    [stats?.packs],
  );

  if (query.isError && !stats) {
    return <ErrorState error={query.error} action={<Button variant="outline" onClick={() => query.refetch()}>Try again</Button>} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs text-text-muted">Granularity</Label>
          <OptionSelect
            ariaLabel="Granularity"
            value={granularity}
            options={GRANULARITIES}
            onChange={(value) => setGranularity(value as AdminStatsPurchasesGranularity)}
            className="w-32"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={feeId} className="text-xs text-text-muted">
            Store fee (%)
          </Label>
          <div className="flex items-center gap-1.5">
            <Input
              id={feeId}
              type="number"
              inputMode="decimal"
              min={0}
              max={50}
              step={1}
              value={feeInput}
              onChange={(e) => setFeeInput(e.target.value)}
              aria-invalid={!feeValid}
              className="h-8 w-20"
            />
            {['15', '30'].map((preset) => (
              <Button
                key={preset}
                size="sm"
                variant={feeInput === preset ? 'secondary' : 'ghost'}
                onClick={() => setFeeInput(preset)}
              >
                {preset}%
              </Button>
            ))}
          </div>
        </div>
        <p className="pb-1.5 text-xs text-text-muted">
          {feeValid ? 'Estimated net = net × (1 − fee). 15% small-business programs, 30% standard.' : 'Fee must be 0–50%. Using 15%.'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Gross revenue"
          value={<Money amount={summary?.grossUsd} />}
          hint={summary ? `${formatNumber(summary.purchases)} purchases` : undefined}
          icon={CircleDollarSign}
          accent="accent"
          loading={loading}
        />
        <StatCard
          label="Refunds"
          value={<Money amount={summary?.refundsUsd} />}
          hint={summary ? `${formatNumber(summary.refunds)} refunded` : undefined}
          icon={RotateCcw}
          accent="pink"
          loading={loading}
        />
        <StatCard label="Net revenue" value={<Money amount={summary?.netUsd} />} hint="Gross − refunds" icon={Banknote} accent="sky" loading={loading} />
        <StatCard
          label="Estimated net"
          value={<Money amount={summary?.estimatedNetUsd} />}
          hint={stats ? `After ${formatPercent(stats.fee, { fractionDigits: 1 })} store fee` : undefined}
          icon={ReceiptText}
          accent="sun"
          loading={loading}
        />
        <StatCard
          label="Paying users"
          value={<Num value={summary?.payingUsers} />}
          hint={summary ? `of ${formatNumber(summary.activeUsers)} active users` : undefined}
          icon={Users}
          loading={loading}
        />
        <StatCard label="% paying" value={formatPercent(summary?.payingShare, { fractionDigits: 2 })} hint="Paying ÷ active" icon={Percent} accent="pink" loading={loading} />
        <StatCard label="ARPU" value={<Money amount={summary?.arpuUsd} />} hint="Net ÷ active users" icon={UserRound} accent="sky" loading={loading} />
        <StatCard label="ARPPU" value={<Money amount={summary?.arppuUsd} />} hint="Net ÷ paying users" icon={ShoppingBag} accent="accent" loading={loading} />
      </div>

      <ChartCard
        title="Revenue"
        description="Gross, net (after refunds) and estimated net after the store fee."
        type="area"
        data={byPeriod}
        xKey="period"
        series={[
          { key: 'grossUsd', label: 'Gross' },
          { key: 'netUsd', label: 'Net' },
          { key: 'estimatedNetUsd', label: 'Est. net' },
        ]}
        valueFormatter={chartMoney}
        xFormatter={periodFormatter(granularity)}
        loading={loading}
        height={300}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="By store">
          <BreakdownTable
            dimension="Store"
            loading={loading}
            rows={stats?.byStore.map((r) => ({ ...r, key: r.store, label: STORE_LABELS[r.store] ?? r.store }))}
          />
        </Panel>
        <Panel title="By product type" description="Coin packs, direct pack purchases, premium profile and premium group.">
          <BreakdownTable
            dimension="Product"
            loading={loading}
            rows={stats?.byProductType.map((r) => ({ ...r, key: r.productType, label: PRODUCT_TYPE_LABELS[r.productType] ?? r.productType }))}
          />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="By country" description="Store country of the purchase. Top 10, the rest grouped.">
          <BreakdownTable
            dimension="Country"
            loading={loading}
            limit={10}
            rows={stats?.byCountry.map((r) => ({ ...r, key: r.country ?? 'unknown', label: countryLabel(r.country) }))}
          />
        </Panel>
        <ChartCard
          title="Refunds"
          description="Refunded amount per period (counted when the refund happened)."
          type="bar"
          data={byPeriod}
          xKey="period"
          series={[{ key: 'refundsUsd', label: 'Refunds', color: 'var(--chart-2)' }]}
          valueFormatter={chartMoney}
          xFormatter={periodFormatter(granularity)}
          loading={loading}
          emptyMessage="No refunds in this period."
        />
      </div>

      <ChartCard
        title="Pack unlocks by payment"
        description="Top 12 packs in the period: unlocked with coins, bought in the store (IAP), granted free or via promo code."
        type="bar"
        stacked
        data={packChart}
        xKey="label"
        series={[
          { key: 'COINS', label: 'Coins' },
          { key: 'IAP', label: 'Store (IAP)' },
          { key: 'FREE', label: 'Free' },
          { key: 'PROMO', label: 'Promo' },
        ]}
        loading={loading}
        height={300}
        emptyMessage="No pack was unlocked in this period."
      />

      <Panel title="Per pack" description="Unlock counts by payment method and gross revenue of direct store purchases.">
        <PackTable loading={loading} packs={stats?.packs} />
      </Panel>
    </div>
  );
}

function PackTable({ packs, loading }: { packs: AdminPackUnlocks[] | undefined; loading: boolean }) {
  if (loading) return <Skeleton className="h-40 rounded-input" />;
  if (!packs || packs.length === 0) return <EmptyState title="No unlocks" description="No pack was unlocked in this period." className="py-6" />;
  const sorted = [...packs].sort((a, b) => b.total - a.total || b.iapGrossUsd - a.iapGrossUsd);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="text-left text-xs font-semibold tracking-wide text-text-muted uppercase">
          <tr className="border-b border-border">
            <th className="py-2 pr-3 font-semibold">Pack</th>
            <th className="px-3 py-2 text-right font-semibold">Unlocks</th>
            <th className="px-3 py-2 text-right font-semibold">Coins</th>
            <th className="px-3 py-2 text-right font-semibold">Store</th>
            <th className="px-3 py-2 text-right font-semibold">Free</th>
            <th className="px-3 py-2 text-right font-semibold">Promo</th>
            <th className="py-2 pl-3 text-right font-semibold">IAP gross</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => (
            <tr key={p.packId} className="border-b border-border last:border-0">
              <td className="py-2.5 pr-3">
                <span className="mr-2" aria-hidden>
                  {p.emoji ?? '📦'}
                </span>
                <span className="font-medium">{p.name}</span>
                <span className="ml-2 text-xs text-text-muted">{p.slug}</span>
              </td>
              <td className="px-3 py-2.5 text-right font-semibold">
                <Num value={p.total} />
              </td>
              <td className="px-3 py-2.5 text-right">
                <Num value={p.byPaidWith.COINS} />
              </td>
              <td className="px-3 py-2.5 text-right">
                <Num value={p.byPaidWith.IAP} />
              </td>
              <td className="px-3 py-2.5 text-right">
                <Num value={p.byPaidWith.FREE} />
              </td>
              <td className="px-3 py-2.5 text-right">
                <Num value={p.byPaidWith.PROMO} />
              </td>
              <td className="py-2.5 pl-3 text-right">
                <Money amount={p.iapGrossUsd} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
