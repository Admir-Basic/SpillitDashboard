'use client';

import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { LOCALES, type FieldIssue, type Locale } from './lib';

/** Card-like section used across the packs / questions / config pages. */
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
    <section className={cn('flex flex-col gap-5 rounded-card border border-border bg-surface p-6', className)}>
      {title || actions ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            {title ? <h2 className="font-display text-lg font-bold">{title}</h2> : null}
            {description ? <p className="text-sm text-text-muted">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Label + control + hint + inline issues. */
export function Field({
  label,
  htmlFor,
  hint,
  issues,
  className,
  children,
  aside,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  issues?: FieldIssue[];
  className?: string;
  children: ReactNode;
  /** Small element on the right of the label (locale switch, counter…). */
  aside?: ReactNode;
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={htmlFor}>{label}</Label>
        {aside}
      </div>
      {children}
      {hint ? <p className="text-xs text-text-muted">{hint}</p> : null}
      {issues?.length ? <IssueList issues={issues} compact /> : null}
    </div>
  );
}

export function IssueList({ issues, compact, title }: { issues: FieldIssue[]; compact?: boolean; title?: string }) {
  if (!issues.length) return null;
  return (
    <div role="alert" className={cn('rounded-input bg-danger-soft text-danger', compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm')}>
      {title ? (
        <p className="mb-1 flex items-center gap-1.5 font-semibold">
          <CircleAlert className="size-4" aria-hidden />
          {title}
        </p>
      ) : null}
      <ul className="flex flex-col gap-0.5">
        {issues.map((issue, i) => (
          <li key={`${issue.path}-${i}`}>
            {issue.path ? <span className="font-mono font-semibold">{issue.path}</span> : null}
            {issue.path ? ': ' : null}
            {issue.message}
          </li>
        ))}
      </ul>
    </div>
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

/** en / bs pill switch; a dot marks locales that still miss a translation. */
export function LocaleSwitch({
  value,
  onChange,
  missing = [],
  invalid = [],
}: {
  value: Locale;
  onChange: (locale: Locale) => void;
  missing?: Locale[];
  invalid?: Locale[];
}) {
  return (
    <div role="tablist" aria-label="Language" className="inline-flex rounded-pill bg-surface-alt p-0.5">
      {LOCALES.map((locale) => {
        const active = locale === value;
        const isInvalid = invalid.includes(locale);
        const isMissing = !isInvalid && missing.includes(locale);
        return (
          <button
            key={locale}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(locale)}
            className={cn(
              'relative inline-flex h-6 items-center gap-1 rounded-pill px-2.5 text-xs font-semibold uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active ? 'bg-primary text-on-dark' : 'text-text-muted hover:text-text',
            )}
            title={isInvalid ? 'Has errors' : isMissing ? 'Translation missing' : undefined}
          >
            {locale}
            {isInvalid ? <span aria-hidden className="size-1.5 rounded-full bg-danger" /> : null}
            {isMissing ? <span aria-hidden className="size-1.5 rounded-full bg-sun" /> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Switch row: label + description on the left, control on the right. */
export function ToggleRow({ label, description, control }: { label: ReactNode; description?: ReactNode; control: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-input bg-surface-alt/60 px-3 py-2.5">
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-medium">{label}</span>
        {description ? <span className="text-xs text-text-muted">{description}</span> : null}
      </div>
      {control}
    </div>
  );
}

export const nativeSelectClass =
  'h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30';
