'use client';

import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, Search, X } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';

import {
  getAdminListBannedWordsQueryKey,
  useAdminAddBannedWords,
  useAdminDeleteBannedWord,
  useAdminListBannedWords,
} from '@/api/generated/endpoints/admin-content/admin-content';
import type { AdminBannedWord, AdminLocale } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { EmptyState, ErrorState } from '@/components/admin/states';
import { actionErrorMessage, rethrowReadable, Section } from '@/components/admin/users/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { cn } from '@/lib/utils';

const LOCALES: { value: AdminLocale; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'bs', label: 'Bosnian' },
];

/** Split pasted text into words: commas, semicolons or new lines; trimmed, de-duplicated. */
function parseWords(text: string): string[] {
  const seen = new Set<string>();
  for (const raw of text.split(/[\n,;]+/)) {
    const w = raw.trim();
    if (w) seen.add(w);
  }
  return [...seen];
}

export function BannedWords() {
  const ids = useId();
  const queryClient = useQueryClient();
  const [locale, setLocale] = useState<AdminLocale>('en');
  const [search, setSearch] = useState('');
  const q = useDebouncedValue(search.trim(), 300);
  const [draft, setDraft] = useState('');
  const [toDelete, setToDelete] = useState<AdminBannedWord | null>(null);

  const query = useAdminListBannedWords({ locale, q: q || undefined }, { query: { placeholderData: keepPreviousData } });
  const add = useAdminAddBannedWords();
  const remove = useAdminDeleteBannedWord();

  const words = parseWords(draft);
  const tooLong = words.filter((w) => w.length > 60);
  const canAdd = words.length > 0 && words.length <= 500 && tooLong.length === 0 && !add.isPending;
  const items = query.data?.items ?? [];

  async function handleAdd() {
    if (!canAdd) return;
    try {
      const result = await add.mutateAsync({ data: { locale, words } });
      void queryClient.invalidateQueries({ queryKey: getAdminListBannedWordsQueryKey() });
      setDraft('');
      const skipped = words.length - result.added;
      toast.success(`Added ${result.added} word${result.added === 1 ? '' : 's'} (${locale.toUpperCase()})`, {
        description: skipped > 0 ? `${skipped} already on the list.` : undefined,
      });
    } catch (err) {
      toast.error(actionErrorMessage(err));
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Section
        title="Banned words"
        count={query.data ? items.length : undefined}
        description="Member-written questions containing any of these words are rejected (the app checks every language list). Lists are kept per language for upkeep."
        actions={
          <div role="tablist" aria-label="Language" className="inline-flex rounded-pill bg-surface-alt p-1">
            {LOCALES.map((l) => (
              <button
                key={l.value}
                type="button"
                role="tab"
                aria-selected={locale === l.value}
                onClick={() => setLocale(l.value)}
                className={cn(
                  'rounded-pill px-3 py-1 text-xs font-semibold text-text-muted outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-ring',
                  locale === l.value && 'bg-primary text-on-dark hover:text-on-dark',
                )}
              >
                {l.label}
              </button>
            ))}
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="relative max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search words…"
              aria-label="Search banned words"
              maxLength={60}
              className="h-9 rounded-pill pl-9"
            />
            {query.isFetching && !query.isPending ? (
              <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-text-muted" aria-label="Refreshing" />
            ) : null}
          </div>

          {query.isPending ? (
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 12 }, (_, i) => (
                <Skeleton key={i} className="h-7 w-20 rounded-pill" />
              ))}
            </div>
          ) : query.isError ? (
            <ErrorState error={query.error} action={<Button variant="outline" onClick={() => query.refetch()}>Try again</Button>} />
          ) : items.length === 0 ? (
            <EmptyState
              title={q ? 'No matches' : 'No banned words yet'}
              description={q ? 'Try another search.' : `Add the first ${locale === 'en' ? 'English' : 'Bosnian'} words on the right.`}
              className="py-8"
            />
          ) : (
            <ul className="flex flex-wrap gap-2" aria-label="Banned words">
              {items.map((w) => (
                <li
                  key={w.id}
                  className="inline-flex h-7 items-center gap-1 rounded-pill border border-border bg-surface-alt pr-1 pl-3 font-mono text-xs"
                >
                  {w.word}
                  <button
                    type="button"
                    onClick={() => setToDelete(w)}
                    aria-label={`Remove “${w.word}”`}
                    className="flex size-5 items-center justify-center rounded-full text-text-muted outline-none hover:bg-danger-soft hover:text-danger focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="size-3" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Section>

      <Section title={`Add words (${locale.toUpperCase()})`} description="One per line, or separated by commas. Up to 500 at once, 60 characters each.">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void handleAdd();
          }}
        >
          <Textarea
            id={`${ids}-words`}
            aria-label="Words to ban"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={6}
            placeholder={'word one\nword two, word three'}
          />
          <p className={cn('text-xs', tooLong.length > 0 || words.length > 500 ? 'text-danger' : 'text-text-muted')}>
            {tooLong.length > 0
              ? `Too long (max 60): ${tooLong.slice(0, 3).join(', ')}${tooLong.length > 3 ? '…' : ''}`
              : words.length > 500
                ? `${words.length} words — max 500 per batch.`
                : `${words.length} word${words.length === 1 ? '' : 's'} ready`}
          </p>
          <Button type="submit" disabled={!canAdd} className="self-start">
            {add.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
            Add to {locale.toUpperCase()} list
          </Button>
        </form>
      </Section>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        title={`Remove “${toDelete?.word ?? ''}”?`}
        description="Member-written questions with this word will be accepted again. Saved in the audit log."
        confirmLabel="Remove word"
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await remove.mutateAsync({ wordId: toDelete.id });
            void queryClient.invalidateQueries({ queryKey: getAdminListBannedWordsQueryKey() });
            toast.success(`Removed “${toDelete.word}”`);
          } catch (err) {
            toast.error(actionErrorMessage(err));
            rethrowReadable(err);
          }
        }}
      />
    </div>
  );
}
