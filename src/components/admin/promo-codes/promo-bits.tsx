'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

import type { AdminPromoCode } from '@/api/generated/model';
import { StatusBadge } from '@/components/admin/status-badge';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Backend `active` = not expired and not fully used; explain why when it isn't. */
export function PromoStatusBadge({ promo }: { promo: Pick<AdminPromoCode, 'active' | 'usedCount' | 'maxUses'> }) {
  if (promo.active) {
    return (
      <StatusBadge tone="success" dot>
        Active
      </StatusBadge>
    );
  }
  if (promo.usedCount >= promo.maxUses) return <StatusBadge tone="warning">Used up</StatusBadge>;
  return <StatusBadge tone="neutral">Expired</StatusBadge>;
}

/** What redeeming the code gives: coins / pack / premium chips. */
export function PromoRewards({ promo }: { promo: Pick<AdminPromoCode, 'coins' | 'pack' | 'premium'> }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {promo.coins ? (
        <StatusBadge tone="warning">
          <span aria-hidden>🪙</span>
          {formatNumber(promo.coins)} coins
        </StatusBadge>
      ) : null}
      {promo.pack ? (
        <StatusBadge tone="info">
          <span aria-hidden>📦</span>
          {promo.pack.name}
        </StatusBadge>
      ) : null}
      {promo.premium ? (
        <StatusBadge tone="pink">
          <span aria-hidden>👑</span>
          Premium
        </StatusBadge>
      ) : null}
    </span>
  );
}

export function UsageBar({ used, max, className }: { used: number; max: number; className?: string }) {
  const share = max > 0 ? Math.min(used / max, 1) : 0;
  return (
    <span className={cn('flex min-w-28 flex-col gap-1', className)}>
      <span className="text-sm tabular-nums">
        {formatNumber(used)} <span className="text-text-muted">/ {formatNumber(max)}</span>
      </span>
      <span className="h-1.5 w-full overflow-hidden rounded-pill bg-surface-alt">
        <span className={cn('block h-full rounded-pill', share >= 1 ? 'bg-sun' : 'bg-primary')} style={{ width: `${share * 100}%` }} />
      </span>
    </span>
  );
}

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void navigator.clipboard.writeText(code).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="inline-flex items-center gap-1.5 rounded-input bg-surface-alt px-2 py-1 font-mono text-sm font-semibold tracking-wide text-text hover:bg-primary-soft"
      aria-label={`Copy ${code}`}
      title="Copy code"
    >
      {code}
      {copied ? <Check className="size-3.5 text-accent-text" aria-hidden /> : <Copy className="size-3.5 text-text-muted" aria-hidden />}
    </button>
  );
}
