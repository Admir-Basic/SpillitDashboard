'use client';

/**
 * Small helpers shared by the Purchases, Support, Promo codes and Broadcasts pages (same owner).
 * Kept out of the shared kit on purpose — see docs/pages-brief.md.
 */

import type { ReactNode } from 'react';

import { isApiError } from '@/api/client';
import { errorMessage } from '@/components/admin/states';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatDateTimeUtc } from '@/lib/format';
import { cn } from '@/lib/utils';

// ───────────────────────────── Select with labels ─────────────────────────────

export type Option<T extends string = string> = { value: T; label: ReactNode };

/** Sentinel for "no filter" — Base UI Select can't hold an empty string nicely. */
export const ANY = '__any__';

type OptionSelectProps<T extends string> = {
  value: T | typeof ANY;
  onChange: (value: T | typeof ANY) => void;
  options: Option<T>[];
  /** Adds an "any" option first (value `ANY`) with this label, e.g. "All stores". */
  anyLabel?: string;
  ariaLabel: string;
  className?: string;
  size?: 'sm' | 'default';
  disabled?: boolean;
  id?: string;
};

/** Labeled select (shows the option label, not the raw enum value). */
export function OptionSelect<T extends string>({
  value,
  onChange,
  options,
  anyLabel,
  ariaLabel,
  className,
  size = 'default',
  disabled,
  id,
}: OptionSelectProps<T>) {
  const all: Option<string>[] = anyLabel ? [{ value: ANY, label: anyLabel }, ...options] : options;
  return (
    <Select<string>
      value={value as string}
      items={all}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) onChange(next as T | typeof ANY);
      }}
    >
      <SelectTrigger id={id} size={size} aria-label={ariaLabel} className={cn('min-w-36', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {all.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** `ANY` → undefined, for query params. */
export function orUndefined<T extends string>(value: T | typeof ANY): T | undefined {
  return value === ANY ? undefined : value;
}

// ───────────────────────────── Layout bits ─────────────────────────────

export function Panel({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('flex flex-col gap-4 rounded-card border border-border bg-surface p-5', className)}>
      {title || actions ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            {title ? <h2 className="font-display text-lg font-bold">{title}</h2> : null}
            {description ? <p className="text-sm text-text-muted">{description}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function InlineError({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-input bg-danger-soft px-3 py-2 text-sm text-danger">
      {message}
    </p>
  );
}

// ───────────────────────────── Errors ─────────────────────────────

/** Backend `code` → readable message (falls back to the generic `errorMessage`). */
export function apiErrorMessage(error: unknown, codes: Record<string, string> = {}, fallback?: string): string {
  if (isApiError(error) && error.code && codes[error.code]) return codes[error.code];
  if (isApiError(error) && error.code === 'NOT_FOUND') return 'It no longer exists — refresh the page.';
  return errorMessage(error, fallback);
}

export function isForbidden(error: unknown): boolean {
  return isApiError(error) && error.status === 403;
}

// ───────────────────────────── Labels ─────────────────────────────

/** `PREMIUM_PROFILE` → `Premium profile`. */
export function humanize(value: string): string {
  const text = value.replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const STORE_LABELS: Record<string, string> = { APP_STORE: 'App Store', PLAY_STORE: 'Google Play' };
export const PLATFORM_LABELS: Record<string, string> = { IOS: 'iOS', ANDROID: 'Android', WEB: 'Web' };
export const PRODUCT_TYPE_LABELS: Record<string, string> = {
  COINS: 'Coin packs',
  PACK: 'Direct pack',
  PREMIUM_PROFILE: 'Premium profile',
  PREMIUM_GROUP: 'Premium group',
};
export const LOCALE_LABELS: Record<string, string> = { en: 'English', bs: 'Bosnian' };

/** ISO country code → "🇧🇦 BA" (falls back to the code). */
export function countryLabel(code: string | null): string {
  if (!code) return 'Unknown';
  const upper = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return upper;
  const flag = String.fromCodePoint(...[...upper].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
  return `${flag} ${upper}`;
}

// ───────────────────────────── Dates ─────────────────────────────

const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM-DD` of a Date in UTC. */
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Value for `<input type="datetime-local">` in the browser's local time. */
export function toLocalInputValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `<input type="datetime-local">` value (browser-local) → ISO UTC string, or null when empty/invalid. */
export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** "= 01 Dec 2026, 17:58 UTC" hint under local datetime inputs. */
export function UtcHint({ value }: { value: string }) {
  const iso = localInputToIso(value);
  if (!iso) return null;
  return <p className="text-xs text-text-muted">Your local time · {formatDateTimeUtc(iso)}</p>;
}

// ───────────────────────────── Files ─────────────────────────────

/** Save text as a file in the browser (CSV export). */
export function downloadTextFile(filename: string, content: string, type = 'text/csv;charset=utf-8') {
  // UTF-8 BOM so Excel opens the CSV as UTF-8 (names, currencies) instead of the local code page.
  const bom = /csv/i.test(type) && !content.startsWith('\uFEFF') ? '\uFEFF' : '';
  const blob = new Blob([bom + content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Short id for display (`a1b2c3d4`). */
export function shortId(id: string): string {
  return id.slice(0, 8);
}
