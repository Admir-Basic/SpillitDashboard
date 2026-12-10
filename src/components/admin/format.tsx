'use client';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  formatDateTimeLocal,
  formatDateTimeUtc,
  formatDateUtc,
  formatMoney,
  formatNumber,
  formatRelative,
  toDate,
  type DateInput,
} from '@/lib/format';
import { cn } from '@/lib/utils';

type DateTimeProps = {
  value: DateInput | null | undefined;
  /** `datetime` (default) or `date` only. */
  mode?: 'datetime' | 'date';
  className?: string;
};

/**
 * UTC timestamp (`01 Dec 2026, 17:58 UTC`) with a tooltip showing browser-local time + "x ago".
 * The tooltip content renders only when opened, so SSR output stays deterministic.
 */
export function DateTime({ value, mode = 'datetime', className }: DateTimeProps) {
  const date = value === null || value === undefined ? null : toDate(value);
  if (!date) return <span className={cn('text-text-muted', className)}>—</span>;
  const text = mode === 'date' ? formatDateUtc(date) : formatDateTimeUtc(date);

  return (
    <Tooltip>
      <TooltipTrigger
        render={<time dateTime={date.toISOString()} />}
        className={cn('cursor-default whitespace-nowrap tabular-nums underline decoration-dotted decoration-text-muted/40 underline-offset-4', className)}
      >
        {text}
      </TooltipTrigger>
      <TooltipContent>
        <span className="flex flex-col">
          <span>{formatDateTimeLocal(date)}</span>
          <span className="opacity-70">{formatRelative(date)}</span>
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

type MoneyProps = {
  amount: number | null | undefined;
  currency?: string;
  /** Amount is in cents (minor units). Default: major units, as the backend reports. */
  minorUnits?: boolean;
  compact?: boolean;
  className?: string;
};

export function Money({ amount, currency = 'USD', minorUnits, compact, className }: MoneyProps) {
  const missing = amount === null || amount === undefined;
  return (
    <span className={cn('tabular-nums whitespace-nowrap', missing && 'text-text-muted', className)}>
      {formatMoney(amount, { currency, minorUnits, compact })}
    </span>
  );
}

export function Num({ value, compact, className }: { value: number | null | undefined; compact?: boolean; className?: string }) {
  return <span className={cn('tabular-nums', className)}>{formatNumber(value, { compact })}</span>;
}
