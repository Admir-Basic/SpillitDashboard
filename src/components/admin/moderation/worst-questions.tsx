'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { Loader2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useState } from 'react';

import { useAdminListWorstQuestions } from '@/api/generated/endpoints/admin-moderation/admin-moderation';
import { Num } from '@/components/admin/format';
import { ErrorState } from '@/components/admin/states';
import { StatusBadge } from '@/components/admin/status-badge';
import { EntityLink, FilterSelect, questionTypeLabel, Section, SimpleTable } from '@/components/admin/users/common';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useAdmin } from '@/hooks/use-admin';
import { cn } from '@/lib/utils';

const MIN_VOTES = [
  { value: '5', label: '≥ 5 ratings' },
  { value: '10', label: '≥ 10 ratings' },
  { value: '25', label: '≥ 25 ratings' },
  { value: '50', label: '≥ 50 ratings' },
  { value: '100', label: '≥ 100 ratings' },
] as const;

export function WorstQuestions() {
  const { can } = useAdmin();
  const canOpenPacks = can(['ADMIN', 'CONTENT']);
  const [minVotes, setMinVotes] = useState<(typeof MIN_VOTES)[number]['value']>('10');
  const [includeInactive, setIncludeInactive] = useState(false);
  const query = useAdminListWorstQuestions(
    { minVotes: Number(minVotes), limit: 50, includeInactive: includeInactive ? 'true' : 'false' },
    { query: { placeholderData: keepPreviousData } },
  );
  const items = query.data?.items;

  return (
    <Section
      title="Worst rated questions"
      description="Pack questions with the highest 👎 share — candidates to rewrite or deactivate in their pack."
      flush
      actions={
        <>
          {query.isFetching && !query.isPending ? <Loader2 className="size-4 animate-spin text-text-muted" aria-label="Refreshing" /> : null}
          <FilterSelect
            label="Minimum ratings"
            value={minVotes}
            onChange={(v) => setMinVotes(v ?? '10')}
            options={MIN_VOTES}
            required
          />
          <label className="flex items-center gap-2 text-sm text-text-muted">
            <Switch checked={includeInactive} onCheckedChange={setIncludeInactive} />
            Include inactive
          </label>
        </>
      }
    >
      {query.isPending ? (
        <div className="flex flex-col gap-2 border-t border-border p-5">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-input" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} action={<Button variant="outline" onClick={() => query.refetch()}>Try again</Button>} />
      ) : (
        <SimpleTable
          rows={items ?? []}
          getKey={(q) => q.templateId}
          empty="No questions with enough ratings yet."
          columns={[
            {
              header: 'Question',
              className: 'max-w-xl',
              cell: (q) => (
                <span className="flex flex-col gap-1">
                  <span className={cn('font-medium', !q.isActive && 'text-text-muted line-through')}>{q.text}</span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge>{questionTypeLabel(q.type)}</StatusBadge>
                    {!q.isActive ? <StatusBadge tone="danger">Inactive</StatusBadge> : null}
                  </span>
                </span>
              ),
            },
            {
              header: 'Pack',
              cell: (q) =>
                canOpenPacks ? (
                  <EntityLink href={`/packs/${q.pack.id}`}>{q.pack.name}</EntityLink>
                ) : (
                  <span className="font-medium">{q.pack.name}</span>
                ),
            },
            {
              header: 'Ratings',
              cell: (q) => (
                <span className="flex items-center gap-3 tabular-nums">
                  <span className="flex items-center gap-1 text-accent-text">
                    <ThumbsUp className="size-3.5" aria-hidden />
                    {q.ratingUp}
                  </span>
                  <span className="flex items-center gap-1 text-danger">
                    <ThumbsDown className="size-3.5" aria-hidden />
                    {q.ratingDown}
                  </span>
                </span>
              ),
            },
            {
              header: '👎 share',
              align: 'right',
              cell: (q) => (
                <span className="flex items-center justify-end gap-2">
                  <span className="hidden h-1.5 w-16 overflow-hidden rounded-pill bg-surface-alt md:block" aria-hidden>
                    <span className="block h-full rounded-pill bg-danger" style={{ width: `${q.downPercent}%` }} />
                  </span>
                  <span className="font-semibold tabular-nums">{q.downPercent}%</span>
                </span>
              ),
            },
            { header: 'Used', align: 'right', cell: (q) => <Num value={q.timesUsed} /> },
          ]}
        />
      )}
    </Section>
  );
}
