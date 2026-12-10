'use client';

import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Pin, PinOff, Replace } from 'lucide-react';
import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';

import {
  getAdminListPackQuestionsQueryKey,
  getAdminListPinnedQueryKey,
  useAdminListPinned,
  useAdminUnpinQuestion,
} from '@/api/generated/endpoints/admin-content/admin-content';
import type { AdminPinnedQuestion } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { Panel } from '@/components/admin/packs/form-bits';
import { contentErrorMessage } from '@/components/admin/packs/lib';
import { ErrorState } from '@/components/admin/states';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { PinQuestionDialog } from './pin-question-dialog';
import { QuestionText, TypeBadge } from './question-bits';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function todayIso(): string {
  const now = new Date();
  return iso(now.getFullYear(), now.getMonth(), now.getDate());
}

const noopSubscribe = () => () => undefined;

/**
 * Calendar of pinned "question of the day" dates (PLAN §5.1): pin, replace, unpin.
 * "Today" depends on the browser clock, so the calendar renders only on the client (no `new Date()` in the prerender).
 */
export function PinnedCalendar({ dailyPackId }: { dailyPackId: string | undefined }) {
  const isClient = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  if (!isClient) return <Skeleton className="h-[42rem] rounded-card" />;
  return <PinnedCalendarView dailyPackId={dailyPackId} />;
}

function PinnedCalendarView({ dailyPackId }: { dailyPackId: string | undefined }) {
  const queryClient = useQueryClient();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [pickDate, setPickDate] = useState<string | null>(null);
  const today = todayIso();

  const daysInMonth = new Date(Date.UTC(cursor.year, cursor.month + 1, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(cursor.year, cursor.month, 1)).getUTCDay() + 6) % 7; // Monday = 0
  const from = iso(cursor.year, cursor.month, 1);
  const to = iso(cursor.year, cursor.month, daysInMonth);

  const query = useAdminListPinned({ from, to }, { query: { placeholderData: keepPreviousData } });
  const byDate = new Map((query.data?.items ?? []).map((p) => [p.date, p]));

  const unpin = useAdminUnpinQuestion();

  const shift = (delta: number) =>
    setCursor((c) => {
      const d = new Date(Date.UTC(c.year, c.month + delta, 1));
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
    });

  async function doUnpin(pinned: AdminPinnedQuestion) {
    try {
      await unpin.mutateAsync({ date: pinned.date });
      toast.success('Unpinned.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getAdminListPinnedQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getAdminListPackQuestionsQueryKey(pinned.question.packId) }),
      ]);
    } catch (error) {
      throw new Error(contentErrorMessage(error));
    }
  }

  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  return (
    <Panel
      title="Pinned questions"
      description="Pin a question to a date (holidays, special days) — every group gets it as that day's question. Click a future day to pin."
      actions={
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" aria-label="Previous month" onClick={() => shift(-1)}>
            <ChevronLeft />
          </Button>
          <span className="min-w-36 text-center font-display font-bold">
            {monthFormat.format(new Date(Date.UTC(cursor.year, cursor.month, 1)))}
          </span>
          <Button variant="outline" size="icon-sm" aria-label="Next month" onClick={() => shift(1)}>
            <ChevronRight />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const now = new Date();
              setCursor({ year: now.getFullYear(), month: now.getMonth() });
            }}
          >
            Today
          </Button>
        </div>
      }
    >
      {query.isError ? (
        <ErrorState
          error={query.error}
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((d) => (
            <div key={d} className="px-1 pb-1 text-xs font-semibold tracking-wide text-text-muted uppercase">
              {d}
            </div>
          ))}
          {cells.map((day, i) => {
            if (day === null) return <div key={`empty-${i}`} />;
            const date = iso(cursor.year, cursor.month, day);
            const pinned = byDate.get(date);
            const past = date < today;
            const isToday = date === today;
            if (query.isPending) return <Skeleton key={date} className="h-28 rounded-input" />;

            const head = (
              <span
                className={cn(
                  'flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                  isToday ? 'bg-accent text-on-accent' : 'text-text-muted',
                )}
              >
                {day}
              </span>
            );

            if (!pinned) {
              return (
                <button
                  key={date}
                  type="button"
                  disabled={past}
                  onClick={() => setPickDate(date)}
                  className={cn(
                    'group flex h-28 flex-col gap-1 rounded-input border border-border p-1.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    past ? 'cursor-default bg-surface-alt/20 opacity-60' : 'bg-surface-alt/40 hover:border-primary hover:bg-primary-soft',
                  )}
                  aria-label={past ? `${date}, nothing pinned` : `Pin a question on ${date}`}
                >
                  {head}
                  {past ? null : (
                    <span className="mt-auto hidden items-center gap-1 text-xs text-primary-text group-hover:flex group-focus-visible:flex">
                      <Pin className="size-3" aria-hidden /> Pin
                    </span>
                  )}
                </button>
              );
            }

            return (
              <Popover key={date}>
                <PopoverTrigger
                  render={
                    <button
                      type="button"
                      className={cn(
                        'flex h-28 flex-col gap-1 overflow-hidden rounded-input border p-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        pinned.question.isActive ? 'border-primary/50 bg-primary-soft' : 'border-danger/50 bg-danger-soft',
                        past && 'opacity-70',
                      )}
                    />
                  }
                >
                  <span className="flex items-center justify-between">
                    {head}
                    <Pin className="size-3 text-primary-text" aria-hidden />
                  </span>
                  <span className="line-clamp-3 text-xs leading-snug">{pinned.question.text.en}</span>
                </PopoverTrigger>
                <PopoverContent className="w-80 rounded-card">
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <TypeBadge type={pinned.question.type} />
                      <StatusBadge>
                        <span className="font-mono">{pinned.question.packSlug}</span>
                      </StatusBadge>
                      {pinned.question.isActive ? null : <StatusBadge tone="danger">Inactive</StatusBadge>}
                    </div>
                    <QuestionText text={pinned.question.text.en} className="font-display font-bold" />
                    {pinned.question.text.bs ? (
                      <QuestionText text={String(pinned.question.text.bs)} className="text-sm text-text-muted" />
                    ) : null}
                    <Link href={`/packs/${pinned.question.packId}?tab=questions`} className="text-sm text-highlight hover:underline">
                      Open pack →
                    </Link>
                    {past ? (
                      <p className="text-xs text-text-muted">This date has passed.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => setPickDate(date)}>
                          <Replace aria-hidden /> Replace
                        </Button>
                        <ConfirmDialog
                          trigger={
                            <Button size="sm" variant="destructive">
                              <PinOff aria-hidden /> Unpin
                            </Button>
                          }
                          title="Unpin this question?"
                          description="Groups get a regular question of the day on that date instead."
                          confirmLabel="Unpin"
                          onConfirm={() => doUnpin(pinned)}
                        />
                      </div>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
            );
          })}
        </div>
      )}
      <PinQuestionDialog date={pickDate} dailyPackId={dailyPackId} onClose={() => setPickDate(null)} />
    </Panel>
  );
}
