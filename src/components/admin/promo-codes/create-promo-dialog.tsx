'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Dices, Loader2, Plus } from 'lucide-react';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import { useAdminListPacks } from '@/api/generated/endpoints/admin-content/admin-content';
import { getAdminListPromoCodesQueryKey, useAdminCreatePromoCode } from '@/api/generated/endpoints/admin-promo-codes/admin-promo-codes';
import type { AdminCreatePromoCodeRequest } from '@/api/generated/model';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ANY, apiErrorMessage, InlineError, localInputToIso, OptionSelect, UtcHint } from '@/components/admin/purchases/shared';

const CODE_RE = /^[A-Z0-9_-]{3,32}$/;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `SPILL-${Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('')}`;
}

const CODES: Record<string, string> = {
  ALREADY_EXISTS: 'A promo code with this code already exists.',
  NOT_FOUND: 'That pack no longer exists.',
};

export function CreatePromoDialog() {
  const queryClient = useQueryClient();
  const ids = { code: useId(), coins: useId(), pack: useId(), premium: useId(), maxUses: useId(), expires: useId() };
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [coins, setCoins] = useState('');
  const [packSlug, setPackSlug] = useState<string>(ANY);
  const [premium, setPremium] = useState(false);
  const [maxUses, setMaxUses] = useState('1');
  const [expiresAt, setExpiresAt] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const create = useAdminCreatePromoCode();

  const packs = useAdminListPacks({ pageSize: 200, sort: 'order' }, { query: { enabled: open, staleTime: 5 * 60_000 } });
  const packOptions = useMemo(
    () =>
      (packs.data?.items ?? [])
        .filter((p) => !p.isSystem)
        .map((p) => ({ value: p.slug, label: `${p.emoji ?? '📦'} ${p.name.en}${p.isActive ? '' : ' (inactive)'}` })),
    [packs.data],
  );

  function reset() {
    setCode('');
    setCoins('');
    setPackSlug(ANY);
    setPremium(false);
    setMaxUses('1');
    setExpiresAt('');
    setLocalError(null);
    create.reset();
  }

  function onOpenChange(next: boolean) {
    if (create.isPending) return;
    if (next) reset();
    setOpen(next);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLocalError(null);
    const normalized = code.trim().toUpperCase();
    if (!CODE_RE.test(normalized)) return setLocalError('Code: 3–32 characters, letters, digits, - and _.');
    const coinValue = coins === '' ? undefined : Number(coins);
    if (coinValue !== undefined && (!Number.isInteger(coinValue) || coinValue < 1 || coinValue > 1_000_000)) {
      return setLocalError('Coins must be a whole number between 1 and 1,000,000.');
    }
    const uses = Number(maxUses);
    if (!Number.isInteger(uses) || uses < 1 || uses > 10_000_000) return setLocalError('Max uses must be between 1 and 10,000,000.');
    const pack = packSlug === ANY ? undefined : packSlug;
    if (!coinValue && !pack && !premium) return setLocalError('A code must give coins, a pack or premium.');
    const expiryIso = localInputToIso(expiresAt);
    if (expiresAt && !expiryIso) return setLocalError('Invalid expiry date.');

    const data: AdminCreatePromoCodeRequest = { code: normalized, maxUses: uses, premium };
    if (coinValue) data.coins = coinValue;
    if (pack) data.packSlug = pack;
    if (expiryIso) data.expiresAt = expiryIso;

    try {
      const promo = await create.mutateAsync({ data });
      await queryClient.invalidateQueries({ queryKey: getAdminListPromoCodesQueryKey() });
      toast.success(`Promo code ${promo.code} created.`);
      setOpen(false);
    } catch {
      // Shown inline.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          <Button>
            <Plus aria-hidden />
            New promo code
          </Button>
        }
      />
      <DialogContent className="rounded-card p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-bold">New promo code</DialogTitle>
          <DialogDescription>Users redeem it once each in the app. It can give coins, a pack (for a group they pick) and/or premium.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor={ids.code}>Code</Label>
            <div className="flex gap-2">
              <Input
                id={ids.code}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ''))}
                maxLength={32}
                placeholder="SUMMER-PARTY"
                className="font-mono tracking-wide uppercase"
                autoComplete="off"
                autoFocus
                required
              />
              <Button type="button" variant="outline" onClick={() => setCode(randomCode())} aria-label="Generate a random code">
                <Dices aria-hidden />
                Generate
              </Button>
            </div>
            <p className="text-xs text-text-muted">3–32 characters: A–Z, 0–9, - and _. Redeemed case-insensitively.</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor={ids.coins}>
                Coins <span className="font-normal text-text-muted">(optional)</span>
              </Label>
              <Input id={ids.coins} type="number" inputMode="numeric" min={1} max={1_000_000} step={1} value={coins} onChange={(e) => setCoins(e.target.value)} placeholder="0" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={ids.maxUses}>Max uses</Label>
              <Input id={ids.maxUses} type="number" inputMode="numeric" min={1} max={10_000_000} step={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} required />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor={ids.pack}>
              Pack <span className="font-normal text-text-muted">(optional)</span>
            </Label>
            <OptionSelect
              id={ids.pack}
              ariaLabel="Pack"
              anyLabel={packs.isPending && open ? 'Loading packs…' : 'No pack'}
              value={packSlug}
              options={packOptions}
              onChange={setPackSlug}
              className="w-full"
            />
            {packs.isError ? <p className="text-xs text-danger">Couldn&apos;t load packs: {apiErrorMessage(packs.error)}</p> : null}
          </div>

          <label htmlFor={ids.premium} className="flex items-center justify-between gap-3 rounded-input border border-border bg-surface-alt/50 px-3 py-2.5">
            <span className="flex flex-col">
              <span className="text-sm font-medium">Premium profile</span>
              <span className="text-xs text-text-muted">Grants Premium to the user who redeems it.</span>
            </span>
            <Switch id={ids.premium} checked={premium} onCheckedChange={(checked) => setPremium(checked)} />
          </label>

          <div className="flex flex-col gap-2">
            <Label htmlFor={ids.expires}>
              Expires <span className="font-normal text-text-muted">(optional — empty = never)</span>
            </Label>
            <Input id={ids.expires} type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
            <UtcHint value={expiresAt} />
          </div>

          <InlineError message={localError ?? (create.error ? apiErrorMessage(create.error, CODES) : null)} />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={create.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Create code
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
