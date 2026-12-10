'use client';

import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import {
  getAdminSearchQuestionsQueryKey,
  useAdminGetPack,
  useAdminListPacks,
  useAdminSearchQuestions,
} from '@/api/generated/endpoints/admin-content/admin-content';
import type {
  AdminAgeRating,
  AdminQuestionSearchItem,
  AdminQuestionType,
  AdminSearchQuestionsSort,
  QuestionTone,
} from '@/api/generated/model';
import { createDataTableColumnHelper, DataTable, useDataTableState, type DataTableColumn, type SortingState } from '@/components/admin/data-table';
import { Num } from '@/components/admin/format';
import { Panel } from '@/components/admin/packs/form-bits';
import { AGE_RATING_SHORT } from '@/components/admin/packs/lib';
import { SimpleSelect } from '@/components/admin/packs/simple-select';
import { StatusBadge } from '@/components/admin/status-badge';
import { QuestionFormSheet } from './question-form-sheet';
import { QuestionText, RatingValue, ToneBadge, TypeBadge } from './question-bits';
import { QUESTION_TONE_ORDER, QUESTION_TONES, QUESTION_TYPE_ORDER, QUESTION_TYPES } from './question-types';

const col = createDataTableColumnHelper<AdminQuestionSearchItem>();

type TriState = 'all' | 'true' | 'false';

function toSort(sorting: SortingState): AdminSearchQuestionsSort | undefined {
  const s = sorting[0];
  if (!s) return undefined;
  if (s.id === 'openReports') return '-openReports';
  const key = `${s.desc ? '-' : ''}${s.id}`;
  return (['createdAt', '-createdAt', 'rating', '-rating', 'timesUsed', '-timesUsed'] as const).find((v) => v === key);
}

/**
 * Search every question in every pack (text in any language) with pack / type / status / age filters.
 * A row opens the same editor sheet as on the pack page.
 */
export function QuestionSearch() {
  const queryClient = useQueryClient();
  const state = useDataTableState({ pageSize: 25, sorting: [{ id: 'createdAt', desc: true }] });
  const [packId, setPackId] = useState<string>('all');
  const [type, setType] = useState<'all' | AdminQuestionType>('all');
  const [tone, setTone] = useState<'all' | QuestionTone>('all');
  const [active, setActive] = useState<TriState>('all');
  const [age, setAge] = useState<'all' | AdminAgeRating>('all');
  const [reported, setReported] = useState<TriState>('all');
  const [editing, setEditing] = useState<AdminQuestionSearchItem | null>(null);

  const params = {
    page: state.params.page,
    pageSize: state.params.pageSize,
    q: state.params.q,
    packId: packId === 'all' ? undefined : packId,
    type: type === 'all' ? undefined : type,
    tone: tone === 'all' ? undefined : tone,
    active: active === 'all' ? undefined : active,
    ageRating: age === 'all' ? undefined : age,
    reported: reported === 'all' ? undefined : reported,
    sort: toSort(state.sorting),
  };
  const query = useAdminSearchQuestions(params, { query: { placeholderData: keepPreviousData } });
  const packs = useAdminListPacks({ page: 1, pageSize: 200, sort: 'order' });
  // The editor sheet needs the full pack (types allowed, age rating, …) — loaded when a row is opened.
  const editingPack = useAdminGetPack(editing?.packId ?? '', { query: { enabled: !!editing } });
  const rows = useMemo(() => query.data?.items ?? [], [query.data]);

  const resetting =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      state.resetPage();
    };

  const columns: DataTableColumn<AdminQuestionSearchItem>[] = [
    col.display({
      id: 'text',
      header: 'Question',
      cell: ({ row }) => {
        const q = row.original;
        return (
          <div className="flex max-w-xl min-w-64 flex-col gap-0.5">
            <QuestionText text={q.text.en} className={q.isActive ? 'font-medium' : 'font-medium text-text-muted'} />
            {q.text.bs ? (
              <QuestionText text={String(q.text.bs)} className="text-xs text-text-muted" />
            ) : (
              <span className="text-xs text-sun-text">No Bosnian translation</span>
            )}
          </div>
        );
      },
    }),
    col.display({
      id: 'pack',
      header: 'Pack',
      cell: ({ row }) => {
        const p = row.original.pack;
        return (
          <Link
            href={`/packs/${p.id}?tab=questions`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium hover:underline"
          >
            <span aria-hidden>{p.emoji ?? '📦'}</span>
            {p.name}
          </Link>
        );
      },
    }),
    col.display({ id: 'type', header: 'Type', cell: ({ row }) => <TypeBadge type={row.original.type} /> }),
    col.display({ id: 'tone', header: 'Tone', cell: ({ row }) => <ToneBadge tone={row.original.tone} /> }),
    col.display({
      id: 'flags',
      header: 'Flags',
      cell: ({ row }) => {
        const q = row.original;
        return (
          <div className="flex flex-wrap gap-1">
            {q.isAnonymous ? <StatusBadge tone="info">Anon</StatusBadge> : null}
            {q.ageRating !== 'ALL' ? <StatusBadge tone="pink">{AGE_RATING_SHORT[q.ageRating]}</StatusBadge> : null}
            {!q.isActive ? <StatusBadge dot>Inactive</StatusBadge> : null}
          </div>
        );
      },
    }),
    col.accessor('rating', {
      id: 'rating',
      header: 'Rating',
      enableSorting: true,
      cell: ({ row }) => <RatingValue rating={row.original.rating} up={row.original.ratingUp} down={row.original.ratingDown} />,
      meta: { align: 'right' },
    }),
    col.accessor('timesUsed', {
      id: 'timesUsed',
      header: 'Used',
      enableSorting: true,
      cell: ({ getValue }) => <Num value={getValue()} />,
      meta: { align: 'right' },
    }),
    col.accessor('openReports', {
      id: 'openReports',
      header: 'Reports',
      enableSorting: true,
      cell: ({ getValue }) =>
        getValue() > 0 ? <StatusBadge tone="danger">{getValue()}</StatusBadge> : <span className="text-text-muted">0</span>,
      meta: { align: 'right' },
    }),
  ];

  const typeOptions = [
    { value: 'all' as const, label: 'All types' },
    ...QUESTION_TYPE_ORDER.map((t) => ({ value: t, label: QUESTION_TYPES[t].label })),
  ];
  const packOptions = [
    { value: 'all', label: 'All packs' },
    ...(packs.data?.items ?? []).map((p) => ({ value: p.id, label: `${p.emoji ?? '📦'} ${p.name.en}` })),
  ];

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Search className="size-5 text-primary-text" aria-hidden />
          Search all questions
        </span>
      }
      description="Every pack at once — text in English or Bosnian. Click a question to edit it."
    >
      <DataTable
        {...state.tableProps}
        columns={columns}
        data={rows}
        rowCount={query.data?.total}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(q) => setEditing(q)}
        getRowId={(q) => q.id}
        searchPlaceholder="Search question text…"
        emptyTitle="No questions found"
        emptyDescription="Try other words or fewer filters."
        pageSizeOptions={[25, 50, 100]}
        filters={
          <>
            <SimpleSelect ariaLabel="Pack" value={packId} options={packOptions} onChange={resetting(setPackId)} className="h-9" />
            <SimpleSelect ariaLabel="Type" value={type} options={typeOptions} onChange={resetting(setType)} className="h-9" />
            <SimpleSelect<'all' | QuestionTone>
              ariaLabel="Tone"
              value={tone}
              options={[
                { value: 'all', label: 'Any tone' },
                ...QUESTION_TONE_ORDER.map((t) => ({ value: t, label: QUESTION_TONES[t].label })),
              ]}
              onChange={resetting(setTone)}
              className="h-9"
            />
            <SimpleSelect<TriState>
              ariaLabel="Status"
              value={active}
              options={[
                { value: 'all', label: 'Any status' },
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
              onChange={resetting(setActive)}
              className="h-9"
            />
            <SimpleSelect<'all' | AdminAgeRating>
              ariaLabel="Age rating"
              value={age}
              options={[
                { value: 'all', label: 'Any age' },
                { value: 'ALL', label: 'All ages' },
                { value: 'AGE_16', label: '16+' },
                { value: 'AGE_18', label: '18+' },
              ]}
              onChange={resetting(setAge)}
              className="h-9"
            />
            <SimpleSelect<TriState>
              ariaLabel="Reports"
              value={reported}
              options={[
                { value: 'all', label: 'Reported or not' },
                { value: 'true', label: 'Has open reports' },
                { value: 'false', label: 'No open reports' },
              ]}
              onChange={resetting(setReported)}
              className="h-9"
            />
          </>
        }
      />
      {editing && editingPack.data ? (
        <QuestionFormSheet
          pack={editingPack.data}
          state={{ mode: 'edit', question: editing }}
          onClose={() => {
            setEditing(null);
            void queryClient.invalidateQueries({ queryKey: getAdminSearchQuestionsQueryKey() });
          }}
        />
      ) : null}
    </Panel>
  );
}
