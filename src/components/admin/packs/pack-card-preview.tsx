import type { AdminAgeRating, AdminPackMode } from '@/api/generated/model';
import { Num } from '@/components/admin/format';
import { cn } from '@/lib/utils';
import { HEX_COLOR_PATTERN } from './lib';

export type PackPreviewData = {
  name: string;
  subtitle: string;
  description: string;
  examples: string[];
  emoji: string;
  /** Uploaded icon image — the app shows it instead of the emoji. */
  iconUrl?: string;
  colors: string[];
  priceCoins: number;
  isNew: boolean;
  isOffer: boolean;
  ageRating: AdminAgeRating;
  minMembers: number;
  questionsPerPurchase: number;
  /** QUICK = party pack for quick game rounds (PLAN §3.7). */
  mode?: AdminPackMode;
};

function Chip({ className, children }: { className: string; children: string }) {
  return <span className={cn('inline-flex h-5 items-center rounded-pill px-2 text-[11px] font-bold', className)}>{children}</span>;
}

/**
 * Roughly how the pack looks in the app's Packs tab (PackCardView in spillit-mobile): gradient tile + emoji, name,
 * 2-line subtitle, chips and price — plus the detail sheet texts below. The pack gradient is content (raw hex allowed);
 * without colors the app falls back to the theme's "hot" gradient.
 */
export function PackCardPreview({ data }: { data: PackPreviewData }) {
  const stops = data.colors.filter((c) => HEX_COLOR_PATTERN.test(c));
  const gradient = stops.length >= 2 ? stops : stops.length === 1 ? [stops[0]!, stops[0]!] : null;
  const highlight = data.isNew || data.isOffer;

  return (
    <div className="flex flex-col gap-4">
      <div
        className={cn(
          'flex items-center gap-3.5 rounded-card border-2 bg-surface p-3.5',
          highlight ? 'border-primary shadow-[0_0_24px_-6px_var(--color-primary)]' : 'border-border',
        )}
      >
        <div
          className={cn(
            'flex size-18 shrink-0 items-center justify-center rounded-input text-4xl',
            gradient ? undefined : 'bg-linear-to-br from-primary-deep via-primary to-pink',
          )}
          style={gradient ? { backgroundImage: `linear-gradient(135deg, ${gradient.join(', ')})` } : undefined}
          aria-hidden
        >
          {data.iconUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- object storage URL, any host
            <img src={data.iconUrl} alt="" className="size-14 object-contain" />
          ) : (
            data.emoji || '🎁'
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="truncate font-display text-lg font-bold">{data.name || <span className="text-text-muted">Pack name</span>}</p>
          {data.subtitle ? <p className="line-clamp-2 text-xs text-text-muted">{data.subtitle}</p> : null}
          <div className="mt-0.5 flex flex-wrap gap-1.5">
            {data.mode === 'QUICK' ? <Chip className="bg-sky-soft text-sky-text">⚡ Quick game</Chip> : null}
            {data.priceCoins === 0 ? <Chip className="bg-accent text-on-accent">Free</Chip> : null}
            {data.isOffer ? <Chip className="bg-sun text-on-light">Offer</Chip> : null}
            {data.isNew ? <Chip className="bg-pink text-on-light">New</Chip> : null}
            {data.ageRating === 'AGE_18' ? <Chip className="bg-pink-soft text-pink-text">18+</Chip> : null}
            {data.ageRating === 'AGE_16' ? <Chip className="bg-sun-soft text-sun-text">16+</Chip> : null}
          </div>
          <p className="font-display font-bold text-sun-text">
            {data.priceCoins === 0 ? (
              'Free'
            ) : (
              <>
                <Num value={data.priceCoins} /> coins
              </>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-card border border-border bg-surface-alt/50 p-4 text-sm">
        <p className="text-xs font-semibold tracking-wide text-text-muted uppercase">Detail sheet</p>
        <div className="flex flex-col gap-1">
          <p className="font-semibold">What is this?</p>
          <p className={cn(data.description ? 'text-text' : 'text-text-muted')}>{data.description || 'No description yet.'}</p>
        </div>
        {data.examples.length ? (
          <div className="flex flex-col gap-1.5">
            <p className="font-semibold">Examples</p>
            <ul className="flex flex-col gap-1.5">
              {data.examples.map((example, i) => (
                <li
                  key={i}
                  className="rounded-input bg-linear-to-br from-primary to-primary-deep px-3 py-2 font-display font-bold text-on-dark"
                >
                  {example}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <p className="text-xs text-text-muted">
          {data.mode === 'QUICK'
            ? 'Quick game rounds only · '
            : data.questionsPerPurchase > 0
              ? `${data.questionsPerPurchase} questions per unlock · `
              : ''}
          {data.minMembers}+ members
        </p>
      </div>
    </div>
  );
}
