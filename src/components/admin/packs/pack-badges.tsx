import { Zap } from 'lucide-react';

import type { AdminAgeRating, AdminPackMode } from '@/api/generated/model';
import { Num } from '@/components/admin/format';
import { StatusBadge } from '@/components/admin/status-badge';
import { AGE_RATING_SHORT } from './lib';

type Flags = {
  isSystem?: boolean;
  mode?: AdminPackMode;
  isActive: boolean;
  isNew: boolean;
  isOffer: boolean;
  ageRating: AdminAgeRating;
};

/** "Quick" chip for QUICK (party) packs — played only in quick game rounds (PLAN §3.7). */
export function PackModeBadge({ mode }: { mode: AdminPackMode | undefined }) {
  if (mode !== 'QUICK') return null;
  return (
    <StatusBadge tone="info">
      <Zap className="size-3" aria-hidden />
      Quick
    </StatusBadge>
  );
}

/** Status chips for a pack: active/inactive, system, quick game, new, offer, age rating. */
export function PackFlags({ pack, showActive = true, showMode = true }: { pack: Flags; showActive?: boolean; showMode?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {showActive ? (
        pack.isActive ? (
          <StatusBadge tone="success" dot>
            Active
          </StatusBadge>
        ) : (
          <StatusBadge dot>Inactive</StatusBadge>
        )
      ) : null}
      {pack.isSystem ? <StatusBadge tone="primary">System</StatusBadge> : null}
      {showMode ? <PackModeBadge mode={pack.mode} /> : null}
      {pack.isNew ? <StatusBadge tone="info">New</StatusBadge> : null}
      {pack.isOffer ? <StatusBadge tone="warning">Offer</StatusBadge> : null}
      {pack.ageRating !== 'ALL' ? <StatusBadge tone="pink">{AGE_RATING_SHORT[pack.ageRating]}</StatusBadge> : null}
    </div>
  );
}

/** Coin amount with a coin glyph (sun = coins, PLAN §12.2). */
export function Coins({ value }: { value: number }) {
  if (value === 0) return <span className="text-text-muted">Free</span>;
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <span aria-hidden className="size-2.5 rounded-full bg-sun" />
      <Num value={value} />
    </span>
  );
}
