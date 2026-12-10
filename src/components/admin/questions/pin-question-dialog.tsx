'use client';

import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { Loader2, Pin, Search } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  getAdminListPackQuestionsQueryKey,
  getAdminListPinnedQueryKey,
  useAdminListPackQuestions,
  useAdminListPacks,
  useAdminPinQuestion,
} from '@/api/generated/endpoints/admin-content/admin-content';
import { DateTime } from '@/components/admin/format';
import { InlineError } from '@/components/admin/packs/form-bits';
import { contentErrorMessage } from '@/components/admin/packs/lib';
import { SimpleSelect } from '@/components/admin/packs/simple-select';
import { EmptyState, ErrorState } from '@/components/admin/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { formatDateUtc } from '@/lib/format';
import { QuestionText, RatingValue, ToneBadge, TypeBadge } from './question-bits';

/** Pick a question (daily pack by default, any pack possible) and pin it as the question of the day on `date`. */
export function PinQuestionDialog({
  date,
  dailyPackId,
  onClose,
}: {
  /** `YYYY-MM-DD`, or null when closed. */
  date: string | null;
  dailyPackId: string | undefined;
  onClose: () => void;
}) {
  return (
    <Dialog open={date !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="flex max-h-[85vh] flex-col rounded-card sm:max-w-2xl">
        {date ? <PinPicker key={date} date={date} dailyPackId={dailyPackId} onDone={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function PinPicker({ date, dailyPackId, onDone }: { date: string; dailyPackId: string | undefined; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [packId, setPackId] = useState<string | null>(dailyPackId ?? null);
  const [search, setSearch] = useState('');
  const q = useDebouncedValue(search.trim(), 300);
  const packs = useAdminListPacks({ page: 1, pageSize: 200, sort: 'order' });
  const questions = useAdminListPackQuestions(
    packId ?? '',
    { page: 1, pageSize: 30, q: q || undefined, active: 'true', sort: '-rating' },
    { query: { enabled: Boolean(packId), placeholderData: keepPreviousData } },
  );
  const pin = useAdminPinQuestion({
    mutation: {
      onSuccess: async (pinned) => {
        toast.success(`Pinned for ${formatDateUtc(`${pinned.date}T00:00:00Z`)}.`);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: getAdminListPinnedQueryKey() }),
          queryClient.invalidateQueries({ queryKey: getAdminListPackQuestionsQueryKey(pinned.question.packId) }),
        ]);
        onDone();
      },
      onError: (error) => toast.error("Couldn't pin the question", { description: contentErrorMessage(error) }),
    },
  });

  const packOptions = (packs.data?.items ?? []).map((p) => ({
    value: p.id,
    label: `${p.emoji ?? '📦'} ${p.name.en}${p.isSystem ? ' (question of the day)' : ''}`,
  }));
  const items = questions.data?.items ?? [];

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-display text-lg font-bold">Pin a question for {formatDateUtc(`${date}T00:00:00Z`)}</DialogTitle>
        <DialogDescription>
          Every group gets this question as its question of the day on that date (in the group&apos;s own timezone). Pinned questions
          don&apos;t count against the free daily pack. A date holds one question; a question can be pinned on one date. The group tone still
          applies: a group whose tone excludes the question&apos;s tone gets a regular question instead.
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap gap-2">
        <SimpleSelect
          ariaLabel="Pack"
          placeholder={packs.isPending ? 'Loading packs…' : 'Choose a pack'}
          value={packId}
          onChange={setPackId}
          options={packOptions}
          className="min-w-56"
        />
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search question text…"
            aria-label="Search question text"
            className="h-8 pl-9"
            autoFocus
          />
        </div>
      </div>
      <div className="-mx-1 min-h-48 flex-1 overflow-y-auto px-1">
        {!packId ? (
          <EmptyState title="Choose a pack" description="Pick the pack to search in." />
        ) : questions.isPending ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-16 rounded-input" />
            ))}
          </div>
        ) : questions.isError ? (
          <ErrorState error={questions.error} />
        ) : items.length === 0 ? (
          <EmptyState title="No active questions" description={q ? 'Try a different search.' : 'This pack has no active questions.'} />
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((question) => {
              const pinnedElsewhere = question.pinnedFor && question.pinnedFor !== date;
              const pinnedHere = question.pinnedFor === date;
              return (
                <li key={question.id} className="flex items-center gap-3 rounded-input border border-border bg-surface px-3 py-2.5">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <QuestionText text={question.text.en} className="font-medium" />
                    <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
                      <TypeBadge type={question.type} />
                      <ToneBadge tone={question.tone} />
                      <span>
                        👍 <RatingValue rating={question.rating} up={question.ratingUp} down={question.ratingDown} />
                      </span>
                      <span>used {question.timesUsed}×</span>
                      {pinnedElsewhere ? (
                        <span className="text-sun-text">
                          pinned on <DateTime value={question.pinnedFor!} mode="date" /> — pinning moves it
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={pinnedHere ? 'outline' : 'default'}
                    disabled={pinnedHere || pin.isPending}
                    onClick={() => pin.mutate({ date, data: { templateId: question.id } })}
                  >
                    {pin.isPending && pin.variables?.data.templateId === question.id ? (
                      <Loader2 className="animate-spin" aria-hidden />
                    ) : (
                      <Pin aria-hidden />
                    )}
                    {pinnedHere ? 'Pinned' : 'Pin'}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {pin.error ? <InlineError message={contentErrorMessage(pin.error)} /> : null}
    </>
  );
}
