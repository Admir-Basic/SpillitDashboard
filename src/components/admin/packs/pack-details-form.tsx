'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Lock, Plus, RotateCcw, X } from 'lucide-react';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import {
  getAdminGetPackQueryKey,
  getAdminListPackSectionsQueryKey,
  getAdminListPacksQueryKey,
  useAdminListPackSections,
  useAdminUpdatePack,
} from '@/api/generated/endpoints/admin-content/admin-content';
import type { AdminAgeRating, AdminPackDetail, AdminPackMode, AdminUpdatePackRequest } from '@/api/generated/model';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { Field, InlineError, IssueList, LocaleSwitch, Panel, ToggleRow } from './form-bits';
import {
  AGE_RATING_LABELS,
  apiIssues,
  contentErrorMessage,
  HEX_COLOR_PATTERN,
  LOCALES,
  PACK_MODE_HINT,
  PACK_MODE_LABELS,
  SLUG_PATTERN,
  type FieldIssue,
  type Locale,
} from './lib';
import { PackCardPreview } from './pack-card-preview';
import { PackIconUpload } from './pack-icon-upload';
import { SimpleSelect } from './simple-select';

type LocaleText = Record<Locale, string>;

type PackDraft = {
  slug: string;
  mode: AdminPackMode;
  sectionId: string;
  name: LocaleText;
  subtitle: LocaleText;
  description: LocaleText;
  examples: Record<Locale, [string, string, string]>;
  emoji: string;
  iconUrl: string;
  colors: string[];
  priceCoins: string;
  iapProductId: string;
  questionsPerPurchase: string;
  dailyQuota: string;
  ageRating: AdminAgeRating;
  minMembers: string;
  isNew: boolean;
  isOffer: boolean;
  offerEndsAt: string;
  isActive: boolean;
};

/** Fields the backend refuses to change on the system `daily` pack (+ questionsPerPurchase, unused there). */
const SYSTEM_LOCKED = new Set<keyof PackDraft>(['slug', 'mode', 'priceCoins', 'iapProductId', 'isActive', 'questionsPerPurchase']);

/** Starting gradient when a pack has no colors yet (pack colors are content, not theme tokens). */
const DEFAULT_GRADIENT = ['#8577CC', '#D9849F'];

const IAP_PATTERN = /^[a-z0-9_.]+$/;

function text(value: { en: string; bs?: string; [k: string]: unknown } | null | undefined): LocaleText {
  return { en: value?.en ?? '', bs: typeof value?.bs === 'string' ? value.bs : '' };
}

function examples(value: AdminPackDetail['examples'], locale: Locale): [string, string, string] {
  const list = (locale === 'en' ? value?.en : value?.bs) ?? [];
  return [list[0] ?? '', list[1] ?? '', list[2] ?? ''];
}

/** ISO → `YYYY-MM-DDTHH:mm` for a datetime-local input, shown/edited in UTC. */
function toUtcInput(iso: string | null): string {
  return iso ? iso.slice(0, 16) : '';
}

function fromPack(pack: AdminPackDetail): PackDraft {
  return {
    slug: pack.slug,
    mode: pack.mode,
    sectionId: pack.sectionId ?? 'none',
    name: text(pack.name),
    subtitle: text(pack.subtitle),
    description: text(pack.description),
    examples: { en: examples(pack.examples, 'en'), bs: examples(pack.examples, 'bs') },
    emoji: pack.emoji ?? '',
    iconUrl: pack.iconUrl ?? '',
    colors: pack.color ?? [],
    priceCoins: String(pack.priceCoins),
    iapProductId: pack.iapProductId ?? '',
    questionsPerPurchase: String(pack.questionsPerPurchase),
    dailyQuota: String(pack.dailyQuota),
    ageRating: pack.ageRating,
    minMembers: String(pack.minMembers),
    isNew: pack.isNew,
    isOffer: pack.isOffer,
    offerEndsAt: toUtcInput(pack.offerEndsAt),
    isActive: pack.isActive,
  };
}

function i18nOrNull(value: LocaleText) {
  const en = value.en.trim();
  const bs = value.bs.trim();
  if (!en && !bs) return null;
  return { en, ...(bs ? { bs } : {}) };
}

/** Draft → full update body (numbers parsed, empty → null). Validation happens in `validate`. */
function toBody(d: PackDraft): AdminUpdatePackRequest {
  const en = d.examples.en.map((e) => e.trim()).filter(Boolean);
  const bs = d.examples.bs.map((e) => e.trim()).filter(Boolean);
  return {
    slug: d.slug.trim(),
    mode: d.mode,
    sectionId: d.sectionId === 'none' ? null : d.sectionId,
    name: { en: d.name.en.trim(), ...(d.name.bs.trim() ? { bs: d.name.bs.trim() } : {}) },
    subtitle: i18nOrNull(d.subtitle),
    description: i18nOrNull(d.description),
    examples: en.length || bs.length ? { en, ...(bs.length ? { bs } : {}) } : null,
    emoji: d.emoji.trim() || null,
    iconUrl: d.iconUrl.trim() || null,
    color: d.colors.length ? d.colors.map((c) => c.trim()) : null,
    priceCoins: Number(d.priceCoins),
    iapProductId: d.iapProductId.trim() || null,
    questionsPerPurchase: Number(d.questionsPerPurchase),
    dailyQuota: Number(d.dailyQuota),
    ageRating: d.ageRating,
    minMembers: Number(d.minMembers),
    isNew: d.isNew,
    isOffer: d.isOffer,
    offerEndsAt: d.offerEndsAt ? new Date(`${d.offerEndsAt}:00.000Z`).toISOString() : null,
    isActive: d.isActive,
  };
}

function validate(d: PackDraft, isSystem: boolean): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const int = (key: keyof PackDraft, label: string, min: number, max: number) => {
    if (isSystem && SYSTEM_LOCKED.has(key)) return;
    // Number('') is 0: an empty field must be an error, not a saved 0 (e.g. a free pack).
    const raw = String(d[key]).trim();
    const n = Number(raw);
    if (!raw || !Number.isInteger(n) || n < min || n > max)
      issues.push({ path: key, message: `${label} must be a whole number between ${min} and ${max}` });
  };
  if (!d.name.en.trim()) issues.push({ path: 'name.en', message: 'The English name is required' });
  for (const field of ['subtitle', 'description'] as const) {
    if (!d[field].en.trim() && d[field].bs.trim())
      issues.push({ path: `${field}.en`, message: 'Add the English text too (it is the fallback)' });
  }
  if (!isSystem && (!SLUG_PATTERN.test(d.slug.trim()) || d.slug.trim().length < 2)) {
    issues.push({ path: 'slug', message: '2–60 lowercase letters, digits and dashes' });
  }
  d.colors.forEach((c, i) => {
    if (!HEX_COLOR_PATTERN.test(c.trim())) issues.push({ path: `color.${i}`, message: 'Use a #RRGGBB color' });
  });
  if (!isSystem && d.iapProductId.trim() && !IAP_PATTERN.test(d.iapProductId.trim())) {
    issues.push({ path: 'iapProductId', message: 'Lowercase letters, digits, "_" and "." only' });
  }
  int('priceCoins', 'Price', 0, 1_000_000);
  int('questionsPerPurchase', 'Questions per unlock', 1, 500);
  int('dailyQuota', 'Daily quota', 1, 10);
  int('minMembers', 'Min. members', 2, 30);
  if (d.isOffer && !d.offerEndsAt) issues.push({ path: 'offerEndsAt', message: 'Set when the offer ends' });
  return issues;
}

/** Only the keys that changed vs the saved pack (PATCH); locked system fields are never sent. */
function diffBody(before: AdminUpdatePackRequest, after: AdminUpdatePackRequest, isSystem: boolean): AdminUpdatePackRequest {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(after) as (keyof AdminUpdatePackRequest)[]) {
    if (isSystem && SYSTEM_LOCKED.has(key as keyof PackDraft)) continue;
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) out[key] = after[key];
  }
  return out as AdminUpdatePackRequest;
}

/** "Details" tab of the pack editor: every PLAN §6.1 field + live app card preview. */
export function PackDetailsForm({ pack }: { pack: AdminPackDetail }) {
  const queryClient = useQueryClient();
  const sections = useAdminListPackSections();
  const initial = useMemo(() => fromPack(pack), [pack]);
  const [draft, setDraft] = useState<PackDraft>(initial);
  const [locale, setLocale] = useState<Locale>('en');
  const [localIssues, setLocalIssues] = useState<FieldIssue[]>([]);
  const update = useAdminUpdatePack();
  const isSystem = pack.isSystem;
  const ids = {
    slug: useId(),
    mode: useId(),
    emoji: useId(),
    icon: useId(),
    price: useId(),
    iap: useId(),
    qpp: useId(),
    quota: useId(),
    members: useId(),
    offer: useId(),
    name: useId(),
    subtitle: useId(),
    description: useId(),
  };

  const changes = useMemo(() => diffBody(toBody(initial), toBody(draft), isSystem), [initial, draft, isSystem]);
  const dirty = Object.keys(changes).length > 0;
  const serverIssues = apiIssues(update.error);
  const issues = [...localIssues, ...serverIssues];
  const fieldIssues = (path: string) => localIssues.filter((i) => i.path === path || i.path.startsWith(`${path}.`));

  const set = <K extends keyof PackDraft>(key: K, value: PackDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setText = (key: 'name' | 'subtitle' | 'description', value: string) =>
    setDraft((d) => ({ ...d, [key]: { ...d[key], [locale]: value } }));
  const setExample = (index: number, value: string) =>
    setDraft((d) => {
      const list = [...d.examples[locale]] as [string, string, string];
      list[index] = value;
      return { ...d, examples: { ...d.examples, [locale]: list } };
    });
  const locked = (key: keyof PackDraft) => isSystem && SYSTEM_LOCKED.has(key);
  const isQuick = draft.mode === 'QUICK';
  const packSize = pack.stats.questions.active;

  const missing = LOCALES.filter(
    (l) =>
      l !== 'en' &&
      ((draft.name.en && !draft.name[l]) || (draft.subtitle.en && !draft.subtitle[l]) || (draft.description.en && !draft.description[l])),
  );
  const invalidLocales = LOCALES.filter((l) => localIssues.some((i) => i.path.endsWith(`.${l}`)));

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validate(draft, isSystem);
    setLocalIssues(found);
    if (found.length) return;
    if (!dirty) return;
    try {
      const saved = await update.mutateAsync({ packId: pack.id, data: changes });
      queryClient.setQueryData(getAdminGetPackQueryKey(pack.id), saved);
      void queryClient.invalidateQueries({ queryKey: getAdminListPacksQueryKey() });
      if ('sectionId' in changes) void queryClient.invalidateQueries({ queryKey: getAdminListPackSectionsQueryKey() });
      toast.success('Pack saved.');
    } catch (error) {
      toast.error("Couldn't save the pack", { description: contentErrorMessage(error) });
    }
  }

  const previewExamples = draft.examples[locale].map((e) => e.trim()).filter(Boolean);
  const fallbackExamples = draft.examples.en.map((e) => e.trim()).filter(Boolean);

  return (
    <form onSubmit={onSubmit} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-6">
        {isSystem ? (
          <div className="flex items-start gap-3 rounded-card border border-primary/40 bg-primary-soft px-4 py-3 text-sm">
            <Lock className="mt-0.5 size-4 shrink-0 text-primary-text" aria-hidden />
            <p>
              <span className="font-semibold">System pack.</span> This is the free question-of-the-day pool for every group, so its slug,
              price, IAP product, unlocks and active state are fixed. Texts, colors and the age rating can change.
            </p>
          </div>
        ) : null}

        <Panel
          title="Texts"
          description="Shown on the pack card and its detail sheet. English is required and used when a translation is missing."
          actions={<LocaleSwitch value={locale} onChange={setLocale} missing={missing} invalid={invalidLocales} />}
        >
          <div className="grid gap-4 md:grid-cols-[1fr_6rem]">
            <Field label={`Name (${locale})`} htmlFor={ids.name} issues={fieldIssues(`name.${locale}`)}>
              <Input
                id={ids.name}
                value={draft.name[locale]}
                maxLength={500}
                onChange={(e) => setText('name', e.target.value)}
                placeholder={locale === 'bs' ? draft.name.en : undefined}
              />
            </Field>
            <Field label="Emoji" htmlFor={ids.emoji}>
              <Input
                id={ids.emoji}
                value={draft.emoji}
                maxLength={16}
                onChange={(e) => set('emoji', e.target.value)}
                className="text-center text-lg"
              />
            </Field>
          </div>
          <Field
            label={`Subtitle (${locale})`}
            htmlFor={ids.subtitle}
            hint="One line under the name (2 lines max on the card)."
            issues={fieldIssues(`subtitle.${locale}`)}
          >
            <Input
              id={ids.subtitle}
              value={draft.subtitle[locale]}
              maxLength={500}
              onChange={(e) => setText('subtitle', e.target.value)}
              placeholder={locale === 'bs' ? draft.subtitle.en : undefined}
            />
          </Field>
          <Field label={`"What is this?" (${locale})`} htmlFor={ids.description} issues={fieldIssues(`description.${locale}`)}>
            <Textarea
              id={ids.description}
              rows={3}
              value={draft.description[locale]}
              maxLength={500}
              onChange={(e) => setText('description', e.target.value)}
              placeholder={locale === 'bs' ? draft.description.en : undefined}
            />
          </Field>
          <Field label={`Example questions (${locale})`} hint="Up to 3, shown on the detail sheet.">
            <div className="flex flex-col gap-2">
              {[0, 1, 2].map((i) => (
                <Input
                  key={`${locale}-${i}`}
                  aria-label={`Example ${i + 1} (${locale})`}
                  value={draft.examples[locale][i]}
                  maxLength={200}
                  onChange={(e) => setExample(i, e.target.value)}
                  placeholder={locale === 'bs' ? draft.examples.en[i] || `Example ${i + 1}` : `Example ${i + 1}`}
                />
              ))}
            </div>
          </Field>
        </Panel>

        <Panel title="Look" description="Card gradient and icon. Pack colors are content, so raw hex is fine here.">
          <Field
            label="Gradient"
            issues={fieldIssues('color')}
            hint={draft.colors.length ? 'Start → end color of the card tile.' : 'No colors: the app uses its default "hot" gradient.'}
          >
            {draft.colors.length ? (
              <div className="flex flex-wrap items-center gap-3">
                {draft.colors.slice(0, 2).map((color, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label={i === 0 ? 'Start color' : 'End color'}
                      value={HEX_COLOR_PATTERN.test(color) ? color : '#000000'}
                      onChange={(e) =>
                        set(
                          'colors',
                          draft.colors.map((c, j) => (j === i ? e.target.value.toUpperCase() : c)),
                        )
                      }
                      className="h-8 w-10 cursor-pointer rounded-input border border-border bg-transparent p-0.5"
                    />
                    <Input
                      aria-label={i === 0 ? 'Start color hex' : 'End color hex'}
                      value={color}
                      maxLength={7}
                      onChange={(e) =>
                        set(
                          'colors',
                          draft.colors.map((c, j) => (j === i ? e.target.value : c)),
                        )
                      }
                      className="w-28 font-mono uppercase"
                    />
                  </div>
                ))}
                {draft.colors.length === 1 ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => set('colors', [draft.colors[0]!, DEFAULT_GRADIENT[1]!])}>
                    <Plus aria-hidden /> End color
                  </Button>
                ) : null}
                {draft.colors.length > 2 ? (
                  <span className="text-xs text-text-muted">+{draft.colors.length - 2} more stop(s) kept</span>
                ) : null}
                <Button type="button" variant="ghost" size="sm" onClick={() => set('colors', [])}>
                  <X aria-hidden /> Remove
                </Button>
              </div>
            ) : (
              <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => set('colors', DEFAULT_GRADIENT)}>
                <Plus aria-hidden /> Add gradient
              </Button>
            )}
          </Field>
          <Field label="Icon image" htmlFor={ids.icon} hint="Optional — shown in the app instead of the emoji.">
            <PackIconUpload
              pack={pack}
              iconUrl={draft.iconUrl}
              emoji={draft.emoji}
              onChange={(url) => {
                set('iconUrl', url);
              }}
            />
          </Field>
        </Panel>

        <Panel title="Catalog & pricing">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label={<LockedLabel locked={locked('mode')}>Mode</LockedLabel>}
              htmlFor={ids.mode}
              hint={PACK_MODE_HINT}
              className="md:col-span-2"
            >
              <SimpleSelect<AdminPackMode>
                id={ids.mode}
                ariaLabel="Mode"
                value={draft.mode}
                onChange={(v) => set('mode', v)}
                options={[
                  { value: 'DAILY', label: PACK_MODE_LABELS.DAILY },
                  { value: 'QUICK', label: PACK_MODE_LABELS.QUICK },
                ]}
                disabled={locked('mode')}
                className="w-full md:w-64"
              />
            </Field>
            <Field label={<LockedLabel locked={locked('slug')}>Slug</LockedLabel>} htmlFor={ids.slug} issues={fieldIssues('slug')}>
              <Input
                id={ids.slug}
                value={draft.slug}
                maxLength={60}
                onChange={(e) => set('slug', e.target.value)}
                disabled={locked('slug')}
                className="font-mono"
              />
            </Field>
            <Field label="Section">
              <SimpleSelect
                ariaLabel="Section"
                value={draft.sectionId}
                onChange={(v) => set('sectionId', v)}
                options={[
                  { value: 'none', label: 'No section (hidden from the Packs tab)' },
                  ...(sections.data?.items ?? []).map((s) => ({ value: s.id, label: `${s.emoji ?? ''} ${s.name.en}`.trim() })),
                ]}
                className="w-full"
              />
            </Field>
            <Field
              label={<LockedLabel locked={locked('priceCoins')}>Price (coins)</LockedLabel>}
              htmlFor={ids.price}
              hint="0 = free (once per group)."
              issues={fieldIssues('priceCoins')}
            >
              <Input
                id={ids.price}
                type="number"
                min={0}
                max={1_000_000}
                value={draft.priceCoins}
                onChange={(e) => set('priceCoins', e.target.value)}
                disabled={locked('priceCoins')}
              />
            </Field>
            <Field
              label={<LockedLabel locked={locked('iapProductId')}>IAP product id</LockedLabel>}
              htmlFor={ids.iap}
              hint="Store product for buying with money, e.g. pack_night_out."
              issues={fieldIssues('iapProductId')}
            >
              <Input
                id={ids.iap}
                value={draft.iapProductId}
                maxLength={100}
                onChange={(e) => set('iapProductId', e.target.value)}
                disabled={locked('iapProductId')}
                className="font-mono"
              />
            </Field>
            <Field
              label={<LockedLabel locked={locked('questionsPerPurchase')}>Questions per unlock</LockedLabel>}
              htmlFor={ids.qpp}
              hint={
                isQuick ? (
                  <>
                    Quick game packs are bought once per group as a whole — set this to the pack size ({packSize} active question
                    {packSize === 1 ? '' : 's'}).
                    {packSize > 0 && draft.questionsPerPurchase !== String(packSize) ? (
                      <>
                        {' '}
                        <button
                          type="button"
                          className="text-highlight hover:underline"
                          onClick={() => set('questionsPerPurchase', String(Math.min(packSize, 500)))}
                        >
                          Use {Math.min(packSize, 500)}
                        </button>
                      </>
                    ) : null}
                  </>
                ) : (
                  'Drawn from the pool on each unlock.'
                )
              }
              issues={fieldIssues('questionsPerPurchase')}
            >
              <Input
                id={ids.qpp}
                type="number"
                min={1}
                max={500}
                value={draft.questionsPerPurchase}
                onChange={(e) => set('questionsPerPurchase', e.target.value)}
                disabled={locked('questionsPerPurchase')}
              />
            </Field>
            <Field
              label="Daily quota"
              htmlFor={ids.quota}
              hint={isQuick ? 'Not used — quick game packs never open daily slots.' : 'Questions opened per day while active.'}
              issues={fieldIssues('dailyQuota')}
            >
              <Input
                id={ids.quota}
                type="number"
                min={1}
                max={10}
                value={draft.dailyQuota}
                onChange={(e) => set('dailyQuota', e.target.value)}
                disabled={isQuick}
              />
            </Field>
            <Field label="Age rating">
              <SimpleSelect
                ariaLabel="Age rating"
                value={draft.ageRating}
                onChange={(v) => set('ageRating', v)}
                options={(Object.keys(AGE_RATING_LABELS) as AdminAgeRating[]).map((v) => ({ value: v, label: AGE_RATING_LABELS[v] }))}
                className="w-full"
              />
            </Field>
            <Field label="Min. members" htmlFor={ids.members} hint="Group size needed to unlock." issues={fieldIssues('minMembers')}>
              <Input
                id={ids.members}
                type="number"
                min={2}
                max={30}
                value={draft.minMembers}
                onChange={(e) => set('minMembers', e.target.value)}
              />
            </Field>
          </div>
        </Panel>

        <Panel title="Flags">
          <div className="grid gap-2 md:grid-cols-2">
            <ToggleRow
              label={<LockedLabel locked={locked('isActive')}>Active</LockedLabel>}
              description="Inactive packs can't be unlocked; groups keep what they own."
              control={<Switch checked={draft.isActive} onCheckedChange={(v) => set('isActive', v)} disabled={locked('isActive')} />}
            />
            <ToggleRow
              label="New"
              description='"New" chip + highlighted card.'
              control={<Switch checked={draft.isNew} onCheckedChange={(v) => set('isNew', v)} />}
            />
            <ToggleRow
              label="Offer"
              description='"Offer" chip until the end date.'
              control={<Switch checked={draft.isOffer} onCheckedChange={(v) => set('isOffer', v)} />}
            />
            <Field label="Offer ends (UTC)" htmlFor={ids.offer} issues={fieldIssues('offerEndsAt')}>
              <Input
                id={ids.offer}
                type="datetime-local"
                value={draft.offerEndsAt}
                onChange={(e) => set('offerEndsAt', e.target.value)}
                disabled={!draft.isOffer && !draft.offerEndsAt}
              />
            </Field>
          </div>
        </Panel>

        <div className="sticky bottom-0 z-10 -mx-2 flex flex-col gap-3 rounded-card border border-border bg-bg/90 px-4 py-3 backdrop-blur">
          {issues.length ? <IssueList issues={issues} title="Fix these before saving" /> : null}
          {update.error && !serverIssues.length ? <InlineError message={contentErrorMessage(update.error)} /> : null}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span className={cn('mr-auto text-sm', dirty ? 'text-sun-text' : 'text-text-muted')}>
              {dirty ? 'Unsaved changes' : 'All changes saved'}
            </span>
            <Button
              type="button"
              variant="ghost"
              disabled={!dirty || update.isPending}
              onClick={() => {
                setDraft(initial);
                setLocalIssues([]);
                update.reset();
              }}
            >
              <RotateCcw aria-hidden />
              Discard
            </Button>
            <Button type="submit" disabled={!dirty || update.isPending}>
              {update.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Save details
            </Button>
          </div>
        </div>
      </div>

      <aside className="flex flex-col gap-3 xl:sticky xl:top-6 xl:self-start">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">App preview</h2>
          <LocaleSwitch value={locale} onChange={setLocale} />
        </div>
        <PackCardPreview
          data={{
            name: draft.name[locale] || draft.name.en,
            subtitle: draft.subtitle[locale] || draft.subtitle.en,
            description: draft.description[locale] || draft.description.en,
            examples: previewExamples.length ? previewExamples : fallbackExamples,
            emoji: draft.emoji,
            iconUrl: draft.iconUrl,
            colors: draft.colors,
            priceCoins: Number(draft.priceCoins) || 0,
            isNew: draft.isNew,
            isOffer: draft.isOffer,
            ageRating: draft.ageRating,
            minMembers: Number(draft.minMembers) || 0,
            questionsPerPurchase: isSystem ? 0 : Number(draft.questionsPerPurchase) || 0,
            mode: draft.mode,
          }}
        />
      </aside>
    </form>
  );
}

function LockedLabel({ locked, children }: { locked: boolean; children: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      {children}
      {locked ? <Lock className="size-3 text-text-muted" aria-label="Locked for the system pack" /> : null}
    </span>
  );
}
