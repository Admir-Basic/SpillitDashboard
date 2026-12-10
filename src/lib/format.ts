/**
 * Formatting for the dashboard: en-GB, times shown in UTC (the backend stores UTC; a group's
 * "day" is computed in its own timezone on the backend). Local time is offered as a tooltip.
 */

const LOCALE = 'en-GB';

const utcDateTime = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});
const utcDate = new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const localDateTime = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZoneName: 'short',
});
const relative = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });

export type DateInput = string | number | Date;

export function toDate(value: DateInput): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** `01 Dec 2026, 17:58 UTC` */
export function formatDateTimeUtc(value: DateInput): string {
  const date = toDate(value);
  return date ? `${utcDateTime.format(date)} UTC` : '—';
}

/** `01 Dec 2026` (UTC calendar date) */
export function formatDateUtc(value: DateInput): string {
  const date = toDate(value);
  return date ? utcDate.format(date) : '—';
}

/** Browser-local time with zone — only call on the client (tooltips), never during SSR. */
export function formatDateTimeLocal(value: DateInput): string {
  const date = toDate(value);
  return date ? localDateTime.format(date) : '—';
}

const RELATIVE_STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

/** `3 hours ago` — client only (depends on the current time). */
export function formatRelative(value: DateInput, now = Date.now()): string {
  const date = toDate(value);
  if (!date) return '—';
  const seconds = Math.round((date.getTime() - now) / 1000);
  for (const [unit, size] of RELATIVE_STEPS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return relative.format(seconds, 'second');
}

const numberFormat = new Intl.NumberFormat(LOCALE);
const compactFormat = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });

export function formatNumber(value: number | null | undefined, { compact = false } = {}): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return (compact ? compactFormat : numberFormat).format(value);
}

export function formatPercent(value: number | null | undefined, { fractionDigits = 1, ratio = true } = {}): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat(LOCALE, {
    style: 'percent',
    maximumFractionDigits: fractionDigits,
  }).format(ratio ? value : value / 100);
}

const moneyFormats = new Map<string, Intl.NumberFormat>();

/**
 * Money in major units by default (backend reports `priceUsd: 4.99`). Pass `minorUnits` for cents.
 * `currency` is ISO 4217; defaults to USD (store revenue is normalised to USD by the backend).
 */
export function formatMoney(
  amount: number | null | undefined,
  { currency = 'USD', minorUnits = false, compact = false }: { currency?: string; minorUnits?: boolean; compact?: boolean } = {},
): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  const key = `${currency}|${compact}`;
  let format = moneyFormats.get(key);
  if (!format) {
    try {
      format = new Intl.NumberFormat(LOCALE, {
        style: 'currency',
        currency,
        ...(compact ? { notation: 'compact', maximumFractionDigits: 1 } : {}),
      });
    } catch {
      // Unknown currency code from a store — fall back to "12.34 XYZ".
      format = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return `${format.format(minorUnits ? amount / 100 : amount)} ${currency}`;
    }
    moneyFormats.set(key, format);
  }
  return format.format(minorUnits ? amount / 100 : amount);
}
