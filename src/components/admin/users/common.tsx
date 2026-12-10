'use client';

/**
 * Small building blocks shared by the users / groups / moderation / admins pages
 * (detail sections, mini tables, filter selects, breadcrumbs, error-code mapping).
 * Kept here instead of the shared kit so parallel page work doesn't collide.
 */

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { isApiError } from '@/api/client';
import type { AdminCoinReason, AdminQuestionType } from '@/api/generated/model';
import { QUESTION_TYPES } from '@/components/admin/questions/question-types';
import { errorMessage } from '@/components/admin/states';
import { StatusBadge, type BadgeTone } from '@/components/admin/status-badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

// ───────────────────────────── Errors ─────────────────────────────

const CODE_MESSAGES: Record<string, string> = {
  NOT_FOUND: "It doesn't exist anymore — refresh the page.",
  FORBIDDEN_ROLE: "Your role doesn't allow this.",
  INSUFFICIENT_COINS: 'Not enough coins — turn on “Allow negative balance” to take the user below zero.',
  PACK_ACTIVE: 'The group is still playing this pack — it can get it again once the pack is finished.',
  PACK_AGE_LOCKED: '18+ packs are turned off in this group.',
  GROUP_INACTIVE: "The group doesn't have enough members to play packs yet.",
  PACK_NOT_AVAILABLE: "This pack isn't available (inactive or a system pack).",
  RATE_LIMITED: 'Too many requests — wait a moment and try again.',
  UNAUTHORIZED: 'Your session expired — sign in again.',
};

/** Codes whose backend `message` is already specific and readable. */
const PASS_THROUGH = new Set(['INVALID_STATE', 'PACK_NEEDS_MEMBERS', 'PACK_ALREADY_CLAIMED', 'IMPORT_INVALID']);

/** Backend error `code` → readable message (per-call `overrides` win). */
export function actionErrorMessage(error: unknown, overrides: Record<string, string> = {}): string {
  if (isApiError(error)) {
    const code = error.code;
    if (code && overrides[code]) return overrides[code];
    if (code && CODE_MESSAGES[code]) return CODE_MESSAGES[code];
    if (code && PASS_THROUGH.has(code)) return error.message;
    if (error.status === 400 || error.status === 409) return error.message;
  }
  return errorMessage(error);
}

/** For `ConfirmDialog.onConfirm`: rethrow with a readable message so the dialog shows it. */
export function rethrowReadable(error: unknown, overrides?: Record<string, string>): never {
  throw new Error(actionErrorMessage(error, overrides));
}

// ───────────────────────────── Layout ─────────────────────────────

export function Breadcrumbs({ items }: { items: { label: ReactNode; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 ? <ChevronRight className="size-3.5 opacity-60" aria-hidden /> : null}
            {item.href ? (
              <Link href={item.href} className="hover:text-text hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="max-w-64 truncate text-text">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

type SectionProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Shown as a small pill next to the title. */
  count?: number;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Remove the inner padding (for edge-to-edge tables). */
  flush?: boolean;
};

export function Section({ title, description, count, actions, children, className, flush }: SectionProps) {
  return (
    <section className={cn('flex flex-col overflow-hidden rounded-card border border-border bg-surface', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 pb-4">
        <div className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            {title}
            {count !== undefined ? (
              <span className="rounded-pill bg-surface-alt px-2 py-0.5 font-sans text-xs font-semibold text-text-muted tabular-nums">
                {count}
              </span>
            ) : null}
          </h2>
          {description ? <p className="text-sm text-text-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div className={cn(!flush && 'px-5 pb-5')}>{children}</div>
    </section>
  );
}

/** Label / value grid for profile-style facts. */
export function Facts({ items, className }: { items: { label: string; value: ReactNode }[]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-6 gap-y-2.5 text-sm', className)}>
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-text-muted">{item.label}</dt>
          <dd className="min-w-0 break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export type SimpleColumn<T> = {
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
};

/** Small client-side table for detail sections (already-loaded arrays, no paging). */
export function SimpleTable<T>({
  rows,
  columns,
  getKey,
  empty = 'Nothing here.',
  onRowClick,
}: {
  rows: T[];
  columns: SimpleColumn<T>[];
  getKey: (row: T) => string;
  empty?: ReactNode;
  onRowClick?: (row: T) => void;
}) {
  if (rows.length === 0) {
    return <p className="border-t border-border px-5 py-6 text-center text-sm text-text-muted">{empty}</p>;
  }
  const align = (a?: 'left' | 'right' | 'center') => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left');
  return (
    <div className="border-t border-border">
      <Table>
        <TableHeader>
          <TableRow className="border-border hover:bg-transparent">
            {columns.map((c, i) => (
              <TableHead
                key={i}
                className={cn('h-10 px-5 text-xs font-semibold tracking-wide text-text-muted uppercase', align(c.align), c.className)}
              >
                {c.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={getKey(row)}
              className={cn('border-border', onRowClick && 'cursor-pointer')}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((c, i) => (
                <TableCell key={i} className={cn('px-5 py-2.5 whitespace-normal', align(c.align), c.className)}>
                  {c.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <Skeleton className="h-4 w-40 rounded-input" />
      <Skeleton className="h-9 w-72 rounded-input" />
      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-card" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-64 rounded-card" />
        <Skeleton className="h-64 rounded-card" />
      </div>
    </div>
  );
}

// ───────────────────────────── Filters ─────────────────────────────

const ALL = '__all__';

/** Toolbar select with an "All …" option; `undefined` = no filter. */
export function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  options,
  allLabel,
  required,
  className,
}: {
  label: string;
  value: T | undefined;
  onChange: (value: T | undefined) => void;
  options: readonly { value: T; label: string }[];
  /** Text of the "no filter" option (default `All <label>`). */
  allLabel?: string;
  /** No "All" option (the filter always has a value). */
  required?: boolean;
  className?: string;
}) {
  const items = required ? [...options] : [{ value: ALL, label: allLabel ?? `All ${label.toLowerCase()}` }, ...options];
  return (
    <Select
      items={items}
      value={value ?? ALL}
      onValueChange={(next) => onChange(next === null || next === ALL ? undefined : (next as T))}
    >
      <SelectTrigger size="sm" className={cn('h-9 min-w-36 rounded-pill', className)} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// ───────────────────────────── Badges / links ─────────────────────────────

export const PLATFORM_LABELS: Record<string, string> = { IOS: 'iOS', ANDROID: 'Android', WEB: 'Web' };

export function PlatformBadges({ platforms }: { platforms: readonly string[] }) {
  if (platforms.length === 0) return <span className="text-text-muted">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {platforms.map((p) => (
        <StatusBadge key={p} tone={p === 'IOS' ? 'neutral' : p === 'ANDROID' ? 'success' : 'info'}>
          {PLATFORM_LABELS[p] ?? p}
        </StatusBadge>
      ))}
    </span>
  );
}

export const REPORT_STATUS_TONES: Record<string, BadgeTone> = { OPEN: 'pink', ACTIONED: 'success', DISMISSED: 'neutral' };
export const TICKET_STATUS_TONES: Record<string, BadgeTone> = {
  OPEN: 'pink',
  PENDING_USER: 'warning',
  RESOLVED: 'success',
  CLOSED: 'neutral',
};
export const QUESTION_STATUS_TONES: Record<string, BadgeTone> = { WAITING: 'warning', OPEN: 'info', CLOSED: 'neutral' };

/** `ANDROID` → `Android`, `PENDING_USER` → `Pending user`. */
export function humanize(value: string): string {
  const s = value.replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Question source badge text: `Pack · slug`, `Quick game` (asked in a quick game round, PLAN §3.7),
 * `AI` (written by AI for the group, PLAN §3.15), else humanized.
 */
export function questionSourceLabel(source: string, packSlug?: string | null): string {
  if (source === 'PACK' && packSlug) return `Pack · ${packSlug}`;
  if (source === 'QUICK') return packSlug ? `Quick game · ${packSlug}` : 'Quick game';
  if (source === 'AI') return 'AI';
  return humanize(source);
}

/** Ledger reason of a single coin transaction; exhaustive so new backend reasons fail typecheck. */
const COIN_REASON_LABELS: Record<AdminCoinReason, string> = {
  FIRST_ANSWER_OF_DAY: 'First answer of the day',
  ANSWER: 'Answer',
  REWARDED_AD: 'Rewarded ad',
  REFERRAL: 'Referral',
  STREAK_BONUS: 'Streak bonus',
  PROMO_CODE: 'Promo code',
  IAP_PURCHASE: 'Store purchase',
  IAP_REFUND: 'Store refund',
  CUSTOM_QUESTION: 'Custom question',
  PACK_UNLOCK: 'Pack unlock',
  STREAK_SAVE: 'Streak save',
  ADMIN_ADJUSTMENT: 'Admin adjustment',
  PREDICTION: 'Outcome prediction',
  PHOTO_WIN: 'Photo challenge win',
  AI_QUESTIONS: 'AI questions',
};

export function coinReasonLabel(reason: string): string {
  return COIN_REASON_LABELS[reason as AdminCoinReason] ?? humanize(reason);
}

/** Question type text: the label from `QUESTION_TYPES` (e.g. WRITE → "Written answer"), else humanized (e.g. CUSTOM). */
export function questionTypeLabel(type: string): string {
  return type in QUESTION_TYPES ? QUESTION_TYPES[type as AdminQuestionType].label : humanize(type);
}

export function shortId(id: string): string {
  return id.slice(0, 8);
}

/** Copyable monospace id. */
export function IdText({ id, full }: { id: string; full?: boolean }) {
  return (
    <span title={id} className="font-mono text-xs text-text-muted">
      {full ? id : shortId(id)}
    </span>
  );
}

export function EntityLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      onClick={(e) => e.stopPropagation()}
      className={cn('font-medium text-highlight underline-offset-4 hover:underline', className)}
    >
      {children}
    </Link>
  );
}

export function UserLink({ user }: { user: { id: string; displayName: string | null } | null | undefined }) {
  if (!user) return <span className="text-text-muted">—</span>;
  return <EntityLink href={`/users/${user.id}`}>{user.displayName || `User ${shortId(user.id)}`}</EntityLink>;
}

/** Coin amount with sign + color (ledger rows). */
export function CoinDelta({ amount }: { amount: number }) {
  return (
    <span className={cn('font-semibold tabular-nums', amount > 0 ? 'text-accent-text' : amount < 0 ? 'text-danger' : 'text-text-muted')}>
      {amount > 0 ? '+' : ''}
      {formatNumber(amount)}
    </span>
  );
}

/** Uncontrolled-friendly yes/no chip. */
export function YesNo({ value, yes = 'Yes', no = 'No', tone = 'primary' }: { value: boolean; yes?: string; no?: string; tone?: BadgeTone }) {
  return value ? <StatusBadge tone={tone}>{yes}</StatusBadge> : <span className="text-text-muted">{no}</span>;
}
