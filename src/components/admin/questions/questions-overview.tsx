'use client';

import { ArrowRight, CalendarDays } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { useAdminListPacks } from '@/api/generated/endpoints/admin-content/admin-content';
import { Num } from '@/components/admin/format';
import { Panel } from '@/components/admin/packs/form-bits';
import { ErrorState } from '@/components/admin/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatPercent } from '@/lib/format';
import { PinnedCalendar } from './pinned-calendar';
import { QuestionSearch } from './question-search';

/** /questions: search across all packs, shortcut to the system `daily` pack (question of the day pool), pinned-questions calendar. */
export function QuestionsOverview() {
  const packs = useAdminListPacks({ page: 1, pageSize: 50, q: 'daily', sort: 'order' });
  const daily = packs.data?.items.find((p) => p.isSystem) ?? packs.data?.items.find((p) => p.slug === 'daily');

  return (
    <div className="flex flex-col gap-6">
      <QuestionSearch />

      <Panel
        title={
          <span className="flex items-center gap-2">
            <CalendarDays className="size-5 text-primary-text" aria-hidden />
            Question of the day
          </span>
        }
        description="The free base pool every group draws its daily question from. Each group gets a different selection (limit in App config → limits.dailyPackQuestions). Edit it like any other pack."
        actions={
          daily ? (
            <Button render={<Link href={`/packs/${daily.id}?tab=questions`} />} nativeButton={false}>
              Open daily pack
              <ArrowRight aria-hidden />
            </Button>
          ) : null
        }
      >
        {packs.isPending ? (
          <div className="grid gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-16 rounded-input" />
            ))}
          </div>
        ) : packs.isError ? (
          <ErrorState
            error={packs.error}
            action={
              <Button variant="outline" onClick={() => packs.refetch()}>
                Try again
              </Button>
            }
          />
        ) : !daily ? (
          <p className="text-sm text-text-muted">The system daily pack wasn&apos;t found — run the backend seed.</p>
        ) : (
          <dl className="grid gap-3 sm:grid-cols-4">
            <Metric label="Active questions" value={<Num value={daily.stats.questions.active} />} />
            <Metric label="Total questions" value={<Num value={daily.stats.questions.total} />} />
            <Metric
              label="Rating"
              value={daily.stats.rating.share === null ? '—' : `👍 ${formatPercent(daily.stats.rating.share, { fractionDigits: 0 })}`}
            />
            <Metric label="Status" value={daily.isActive ? 'Active' : 'Inactive'} />
          </dl>
        )}
      </Panel>

      <PinnedCalendar dailyPackId={daily?.id} />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-input bg-surface-alt/60 px-4 py-3">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="font-display text-xl font-bold">{value}</dd>
    </div>
  );
}
