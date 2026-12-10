'use client';

import type { ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';

import { Skeleton } from '@/components/ui/skeleton';
import { formatDateUtc, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { EmptyState, ErrorState } from './states';

/**
 * Chart colors come from the theme (`--chart-1..5` = result-bar palette: lime, pink, sky, sun, violet).
 * Series take them in fixed order — color follows the series, never its rank.
 */
export const CHART_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'] as const;

export type ChartSeries = {
  /** Data key of the value. */
  key: string;
  label: string;
  /** Override the default ordered color (CSS color / `var(--chart-n)`). */
  color?: string;
};

type Datum = Record<string, unknown>;

type ChartCardProps = {
  title: string;
  description?: ReactNode;
  /** Controls in the card header (period select…). */
  actions?: ReactNode;
  type?: 'line' | 'area' | 'bar';
  data: Datum[] | undefined;
  /** Category / time key; ISO date strings are formatted as `01 Dec`. */
  xKey: string;
  series: ChartSeries[];
  stacked?: boolean;
  valueFormatter?: (value: number) => string;
  xFormatter?: (value: unknown) => string;
  height?: number;
  loading?: boolean;
  error?: unknown;
  emptyMessage?: string;
  className?: string;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

function defaultXFormatter(value: unknown): string {
  if (typeof value === 'string' && ISO_DATE.test(value)) return formatDateUtc(value).replace(/ \d{4}$/, '');
  return String(value ?? '');
}

const axisTick = { fill: 'var(--color-text-muted)', fontSize: 12 };

export function ChartCard({
  title,
  description,
  actions,
  type = 'line',
  data,
  xKey,
  series,
  stacked,
  valueFormatter = (value) => formatNumber(value),
  xFormatter = defaultXFormatter,
  height = 260,
  loading,
  error,
  emptyMessage = 'No data for this period.',
  className,
}: ChartCardProps) {
  const colored = series.map((s, i) => ({ ...s, color: s.color ?? CHART_COLORS[i % CHART_COLORS.length] }));

  let body: ReactNode;
  if (loading) {
    body = <Skeleton className="w-full rounded-input" style={{ height }} />;
  } else if (error) {
    body = <ErrorState error={error} className="py-6" />;
  } else if (!data || data.length === 0) {
    body = <EmptyState title="Nothing to show" description={emptyMessage} className="py-6" />;
  } else {
    body = (
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          {renderChart({ type, data, xKey, series: colored, stacked, valueFormatter, xFormatter })}
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <section className={cn('flex flex-col gap-4 rounded-card border border-border bg-surface p-5', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          {description ? <p className="text-sm text-text-muted">{description}</p> : null}
        </div>
        {actions}
      </div>
      {colored.length > 1 ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted" aria-label="Legend">
          {colored.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      ) : null}
      {body}
    </section>
  );
}

function renderChart({
  type,
  data,
  xKey,
  series,
  stacked,
  valueFormatter,
  xFormatter,
}: {
  type: 'line' | 'area' | 'bar';
  data: Datum[];
  xKey: string;
  series: Required<ChartSeries>[];
  stacked?: boolean;
  valueFormatter: (value: number) => string;
  xFormatter: (value: unknown) => string;
}) {
  const margin = { top: 4, right: 8, bottom: 0, left: 0 };
  const shared = (
    <>
      <CartesianGrid vertical={false} stroke="var(--color-border)" />
      <XAxis
        dataKey={xKey}
        tickFormatter={xFormatter}
        tick={axisTick}
        tickLine={false}
        axisLine={false}
        minTickGap={24}
        tickMargin={8}
      />
      <YAxis
        tickFormatter={(v: number) => valueFormatter(v)}
        tick={axisTick}
        tickLine={false}
        axisLine={false}
        width={56}
        allowDecimals={false}
      />
      <Tooltip
        cursor={type === 'bar' ? { fill: 'var(--color-surface-alt)', opacity: 0.6 } : { stroke: 'var(--color-text-muted)', strokeDasharray: '3 3' }}
        content={(props: TooltipContentProps) => (
          <ChartTooltip {...props} series={series} valueFormatter={valueFormatter} xFormatter={xFormatter} />
        )}
      />
    </>
  );

  if (type === 'bar') {
    return (
      <BarChart data={data} margin={margin} barCategoryGap="20%">
        {shared}
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={s.color}
            stackId={stacked ? 'stack' : undefined}
            radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0}
            stroke="var(--color-surface)"
            strokeWidth={stacked ? 1 : 0}
            maxBarSize={40}
          />
        ))}
      </BarChart>
    );
  }

  if (type === 'area') {
    return (
      <AreaChart data={data} margin={margin}>
        {shared}
        {series.map((s) => (
          <Area
            key={s.key}
            dataKey={s.key}
            name={s.label}
            type="monotone"
            stroke={s.color}
            strokeWidth={2}
            fill={s.color}
            fillOpacity={0.15}
            stackId={stacked ? 'stack' : undefined}
            dot={false}
            activeDot={{ r: 4, stroke: 'var(--color-surface)', strokeWidth: 2 }}
          />
        ))}
      </AreaChart>
    );
  }

  return (
    <LineChart data={data} margin={margin}>
      {shared}
      {series.map((s) => (
        <Line
          key={s.key}
          dataKey={s.key}
          name={s.label}
          type="monotone"
          stroke={s.color}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, stroke: 'var(--color-surface)', strokeWidth: 2 }}
        />
      ))}
    </LineChart>
  );
}

function ChartTooltip({
  active,
  payload,
  label,
  series,
  valueFormatter,
  xFormatter,
}: TooltipContentProps & {
  series: Required<ChartSeries>[];
  valueFormatter: (value: number) => string;
  xFormatter: (value: unknown) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-36 rounded-input border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
      <p className="mb-1.5 font-semibold">{xFormatter(label)}</p>
      <ul className="flex flex-col gap-1">
        {series.map((s) => {
          const entry = payload.find((p) => p.dataKey === s.key);
          if (!entry) return null;
          return (
            <li key={s.key} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-text-muted">
                <span aria-hidden className="size-2 rounded-full" style={{ background: s.color }} />
                {s.label}
              </span>
              <span className="font-semibold tabular-nums">
                {typeof entry.value === 'number' ? valueFormatter(entry.value) : String(entry.value ?? '—')}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
