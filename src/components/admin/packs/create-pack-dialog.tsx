'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import {
  getAdminListPackSectionsQueryKey,
  getAdminListPacksQueryKey,
  useAdminCreatePack,
  useAdminListPackSections,
} from '@/api/generated/endpoints/admin-content/admin-content';
import type { AdminPackMode } from '@/api/generated/model';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Field, InlineError, IssueList, ToggleRow } from './form-bits';
import { apiIssues, contentErrorMessage, PACK_MODE_HINT, PACK_MODE_LABELS, slugify, SLUG_PATTERN } from './lib';
import { SimpleSelect } from './simple-select';

/** "New pack" — the minimum to create it; everything else is edited on the pack page. */
export function CreatePackDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus aria-hidden />
        New pack
      </DialogTrigger>
      <DialogContent className="rounded-card sm:max-w-md">{open ? <CreatePackForm onCancel={() => setOpen(false)} /> : null}</DialogContent>
    </Dialog>
  );
}

function CreatePackForm({ onCancel }: { onCancel: () => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const ids = { en: useId(), bs: useId(), slug: useId(), emoji: useId(), price: useId(), mode: useId() };
  const sections = useAdminListPackSections();
  const [nameEn, setNameEn] = useState('');
  const [nameBs, setNameBs] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [emoji, setEmoji] = useState('');
  const [mode, setMode] = useState<AdminPackMode>('DAILY');
  const [sectionId, setSectionId] = useState<string>('none');
  const [price, setPrice] = useState('5000');
  const [isActive, setIsActive] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const create = useAdminCreatePack();
  const issues = apiIssues(create.error);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLocalError(null);
    const s = slug.trim();
    const priceCoins = Number(price);
    if (!nameEn.trim()) return setLocalError('The English name is required.');
    if (!SLUG_PATTERN.test(s) || s.length < 2) return setLocalError('Slug: 2–60 lowercase letters, digits and dashes.');
    // Number('') is 0, so an empty field would silently create a free pack.
    if (!price.trim() || !Number.isInteger(priceCoins) || priceCoins < 0) return setLocalError('Price must be a whole number of coins (0 = free).');
    try {
      const pack = await create.mutateAsync({
        data: {
          slug: s,
          mode,
          name: { en: nameEn.trim(), ...(nameBs.trim() ? { bs: nameBs.trim() } : {}) },
          emoji: emoji.trim() || null,
          sectionId: sectionId === 'none' ? null : sectionId,
          priceCoins,
          isActive,
        },
      });
      toast.success('Pack created — add details and questions.');
      void queryClient.invalidateQueries({ queryKey: getAdminListPacksQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getAdminListPackSectionsQueryKey() });
      router.push(`/packs/${pack.id}`);
    } catch {
      // shown inline
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="font-display text-lg font-bold">New pack</DialogTitle>
        <DialogDescription>Create it here, then fill in texts, colors and questions on the pack page.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <Field label="Name (English)" htmlFor={ids.en}>
          <Input
            id={ids.en}
            value={nameEn}
            maxLength={500}
            autoFocus
            onChange={(e) => {
              setNameEn(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
          />
        </Field>
        <Field label="Emoji" htmlFor={ids.emoji}>
          <Input id={ids.emoji} value={emoji} maxLength={16} onChange={(e) => setEmoji(e.target.value)} className="text-center" />
        </Field>
      </div>
      <Field label="Name (Bosanski)" htmlFor={ids.bs}>
        <Input id={ids.bs} value={nameBs} maxLength={500} onChange={(e) => setNameBs(e.target.value)} />
      </Field>
      <Field label="Slug" htmlFor={ids.slug} hint="Stable identifier, e.g. night-out.">
        <Input
          id={ids.slug}
          value={slug}
          maxLength={60}
          className="font-mono"
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value);
          }}
        />
      </Field>
      <Field
        label="Mode"
        htmlFor={ids.mode}
        hint={
          mode === 'QUICK'
            ? `${PACK_MODE_HINT} After adding questions, set "Questions per unlock" to the pack size.`
            : PACK_MODE_HINT
        }
      >
        <SimpleSelect<AdminPackMode>
          id={ids.mode}
          ariaLabel="Mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'DAILY', label: PACK_MODE_LABELS.DAILY },
            { value: 'QUICK', label: PACK_MODE_LABELS.QUICK },
          ]}
          className="w-full"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Section">
          <SimpleSelect
            ariaLabel="Section"
            value={sectionId}
            onChange={setSectionId}
            options={[
              { value: 'none', label: 'No section' },
              ...(sections.data?.items ?? []).map((s) => ({ value: s.id, label: `${s.emoji ?? ''} ${s.name.en}`.trim() })),
            ]}
            className="w-full"
          />
        </Field>
        <Field label="Price (coins)" htmlFor={ids.price}>
          <Input id={ids.price} type="number" min={0} max={1_000_000} step={1} value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
      </div>
      <ToggleRow
        label="Active"
        description="Leave off until the pack has its questions."
        control={<Switch checked={isActive} onCheckedChange={setIsActive} />}
      />
      <InlineError message={localError ?? (create.error && !issues.length ? contentErrorMessage(create.error) : null)} />
      <IssueList issues={issues} />
      <DialogFooter className="rounded-b-card">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Create pack
        </Button>
      </DialogFooter>
    </form>
  );
}
