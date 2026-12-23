'use client';

import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { CircleCheck, CircleOff, Flame, FolderInput, Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import {
  getAdminGetPackQueryKey,
  getAdminListPackQuestionsQueryKey,
  getAdminListPacksQueryKey,
  useAdminBulkQuestions,
  useAdminListPackQuestions,
  useAdminListPacks,
  useAdminUpdateQuestion,
} from '@/api/generated/endpoints/admin-content/admin-content';
import type {
  AdminBulkQuestionsRequestAction,
  AdminListPackQuestionsSort,
  AdminPackDetail,
  AdminQuestion,
  AdminQuestionType,
  QuestionTone,
} from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import {
  createDataTableColumnHelper,
  DataTable,
  useDataTableState,
  type DataTableColumn,
  type SortingState,
} from '@/components/admin/data-table';
import { DateTime, Num } from '@/components/admin/format';
import { AGE_RATING_SHORT, contentErrorMessage } from '@/components/admin/packs/lib';
import { SimpleSelect } from '@/components/admin/packs/simple-select';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { QuestionFormSheet, type QuestionSheetState } from './question-form-sheet';
import { QuestionText, RatingValue, ToneBadge, TypeBadge } from './question-bits';
import { QUESTION_TONE_ORDER, QUESTION_TONES, QUESTION_TYPE_ORDER, QUESTION_TYPES } from './question-types';

const col = createDataTableColumnHelper<AdminQuestion>();

type TriState = 'all' | 'true' | 'false';

/** Table column id → backend `sort` value (`-x` = descending). */
function toSort(sorting: SortingState): AdminListPackQuestionsSort | undefined {
  const s = sorting[0];
  if (!s) return undefined;
  if (s.id === 'openReports') return '-openReports';
  const key = `${s.desc ? '-' : ''}${s.id}`;
  return (['createdAt', '-createdAt', 'rating', '-rating', 'timesUsed', '-timesUsed'] as const).find((v) => v === key);
}

/** "Questions" tab: filters, sort, bulk activate/deactivate/move, create/edit in a side sheet. */
export function PackQuestionsTab({ pack }: { pack: AdminPackDetail }) {
  const queryClient = useQueryClient();
  const state = useDataTableState({ pageSize: 50, sorting: [{ id: 'createdAt', desc: false }] });
  const [type, setType] = useState<'all' | AdminQuestionType>('all');
  const [tone, setTone] = useState<'all' | QuestionTone>('all');
  const [active, setActive] = useState<TriState>('all');
  const [reported, setReported] = useState<TriState>('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState<QuestionSheetState>(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveTo, setMoveTo] = useState<string | null>(null);
  const [toneOpen, setToneOpen] = useState(false);
  const [toneTo, setToneTo] = useState<QuestionTone | null>(null);

  const params = {
    page: state.params.page,
    pageSize: state.params.pageSize,
    q: state.params.q,
    type: type === 'all' ? undefined : type,
    tone: tone === 'all' ? undefined : tone,
    active: active === 'all' ? undefined : active,
    reported: reported === 'all' ? undefined : reported,
    sort: toSort(state.sorting),
  };
  const query = useAdminListPackQuestions(pack.id, params, { query: { placeholderData: keepPreviousData } });
  const otherPacks = useAdminListPacks({ page: 1, pageSize: 200, sort: 'order' }, { query: { enabled: moveOpen } });
  const bulk = useAdminBulkQuestions();
  const updateOne = useAdminUpdateQuestion();
  // Tone breakdown: three count-only requests (pageSize 1, only `total` is read) on the list endpoint.
  const countOptions = { query: { staleTime: 30_000 } };
  const mildCount = useAdminListPackQuestions(pack.id, { page: 1, pageSize: 1, tone: 'MILD' }, countOptions);
  const normalCount = useAdminListPackQuestions(pack.id, { page: 1, pageSize: 1, tone: 'NORMAL' }, countOptions);
  const spicyCount = useAdminListPackQuestions(pack.id, { page: 1, pageSize: 1, tone: 'SPICY' }, countOptions);
  const toneCounts: Record<QuestionTone, number | undefined> = {
    MILD: mildCount.data?.total,
    NORMAL: normalCount.data?.total,
    SPICY: spicyCount.data?.total,
  };

  const rows = useMemo(() => query.data?.items ?? [], [query.data]);
  const pageIds = rows.map((q) => q.id);
  const selectedOnPage = pageIds.filter((id) => selected.has(id));
  const allOnPage = pageIds.length > 0 && selectedOnPage.length === pageIds.length;

  const resetFilters =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setSelected(new Set());
      state.resetPage();
    };

  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const columns: DataTableColumn<AdminQuestion>[] = [
    col.display({
      id: 'select',
      header: () => (
        <span onClick={(e) => e.stopPropagation()} className="flex">
          <Checkbox
            aria-label="Select all on this page"
            checked={allOnPage}
            indeterminate={selectedOnPage.length > 0 && !allOnPage}
            onCheckedChange={(on) =>
              setSelected((prev) => {
                const next = new Set(prev);
                for (const id of pageIds) {
                  if (on) next.add(id);
                  else next.delete(id);
                }
                return next;
              })
            }
          />
        </span>
      ),
      cell: ({ row }) => (
        <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} className="flex">
          <Checkbox
            aria-label="Select question"
            checked={selected.has(row.original.id)}
            onCheckedChange={(on) => toggle(row.original.id, on)}
          />
        </span>
      ),
      meta: { className: 'w-10' },
    }),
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
            {q.options?.length ? (
              <span className="truncate text-xs text-text-muted">
                {q.options.map((o) => `${o.emoji ?? ''} ${o.label.en}`.trim()).join(' · ')}
              </span>
            ) : null}
          </div>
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
            {q.minMembers > 3 ? <StatusBadge>{q.minMembers}+ members</StatusBadge> : null}
            {q.pinnedFor ? (
              <StatusBadge tone="primary">
                📌 <DateTime value={q.pinnedFor} mode="date" />
              </StatusBadge>
            ) : null}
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
    col.display({
      id: 'active',
      header: 'Status',
      cell: ({ row }) =>
        row.original.isActive ? (
          <StatusBadge tone="success" dot>
            Active
          </StatusBadge>
        ) : (
          <StatusBadge dot>Inactive</StatusBadge>
        ),
    }),
    col.accessor('createdAt', {
      id: 'createdAt',
      header: 'Added',
      enableSorting: true,
      cell: ({ getValue }) => <DateTime value={getValue()} mode="date" />,
    }),
  ];

  const invalidate = (alsoPackId?: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getAdminListPackQuestionsQueryKey(pack.id) }),
      queryClient.invalidateQueries({ queryKey: getAdminGetPackQueryKey(pack.id) }),
      queryClient.invalidateQueries({ queryKey: getAdminListPacksQueryKey() }),
      ...(alsoPackId
        ? [
            queryClient.invalidateQueries({ queryKey: getAdminListPackQuestionsQueryKey(alsoPackId) }),
            queryClient.invalidateQueries({ queryKey: getAdminGetPackQueryKey(alsoPackId) }),
          ]
        : []),
    ]);

  async function runBulk(action: AdminBulkQuestionsRequestAction, packId?: string) {
    const ids = [...selected];
    try {
      const { updated } = await bulk.mutateAsync({ data: { ids, action, ...(packId ? { packId } : {}) } });
      const verb = action === 'activate' ? 'activated' : action === 'deactivate' ? 'deactivated' : 'moved';
      toast.success(`${updated} question${updated === 1 ? '' : 's'} ${verb}.`);
      setSelected(new Set());
      await invalidate(packId);
    } catch (error) {
      throw new Error(contentErrorMessage(error));
    }
  }

  /** The bulk endpoint has no tone action, so tone is set with one PATCH per selected question. */
  async function runSetTone(next: QuestionTone) {
    const ids = [...selected];
    let done = 0;
    let firstError: unknown = null;
    for (const questionId of ids) {
      try {
        await updateOne.mutateAsync({ questionId, data: { tone: next } });
        done += 1;
      } catch (error) {
        firstError ??= error;
      }
    }
    await invalidate();
    const label = QUESTION_TONES[next].label;
    if (firstError) {
      throw new Error(`${done} of ${ids.length} set to ${label}; the rest failed: ${contentErrorMessage(firstError)}`);
    }
    toast.success(`${done} question${done === 1 ? '' : 's'} set to ${label}.`);
    setSelected(new Set());
  }

  const count = selected.size;
  const typeOptions = [
    { value: 'all' as const, label: 'All types' },
    ...QUESTION_TYPE_ORDER.map((t) => ({ value: t, label: QUESTION_TYPES[t].label })),
  ];

  return (
    <div className="flex flex-col gap-3">
      {count > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-card border border-primary/40 bg-primary-soft px-4 py-2.5 text-sm">
          <span className="font-semibold">{count} selected</span>
          <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
            <X aria-hidden /> Clear
          </Button>
          <div className="ml-auto flex flex-wrap gap-2">
            <ConfirmDialog
              trigger={
                <Button variant="outline" size="sm">
                  <CircleCheck aria-hidden /> Activate
                </Button>
              }
              destructive={false}
              title={`Activate ${count} question${count === 1 ? '' : 's'}?`}
              description="They can be picked for groups again."
              confirmLabel="Activate"
              onConfirm={() => runBulk('activate')}
            />
            <ConfirmDialog
              trigger={
                <Button variant="outline" size="sm">
                  <CircleOff aria-hidden /> Deactivate
                </Button>
              }
              title={`Deactivate ${count} question${count === 1 ? '' : 's'}?`}
              description="They won't be picked for groups anymore (groups keep what they already played)."
              confirmLabel="Deactivate"
              onConfirm={() => runBulk('deactivate')}
            />
            <ConfirmDialog
              open={toneOpen}
              onOpenChange={(open) => {
                setToneOpen(open);
                if (!open) setToneTo(null);
              }}
              trigger={
                <Button variant="outline" size="sm">
                  <Flame aria-hidden /> Set tone…
                </Button>
              }
              destructive={false}
              title={`Set the tone of ${count} question${count === 1 ? '' : 's'}`}
              description={
                toneTo
                  ? QUESTION_TONES[toneTo].hint
                  : 'Tone decides which groups get a question from the free daily pool (mild / normal / spicy groups).'
              }
              confirmLabel="Set tone"
              onConfirm={() => {
                if (!toneTo) throw new Error('Choose a tone.');
                return runSetTone(toneTo);
              }}
            >
              <SimpleSelect<QuestionTone>
                ariaLabel="Tone"
                placeholder="Choose a tone"
                value={toneTo}
                onChange={setToneTo}
                options={QUESTION_TONE_ORDER.map((t) => ({ value: t, label: `${QUESTION_TONES[t].emoji} ${QUESTION_TONES[t].label}` }))}
                className="w-full"
              />
            </ConfirmDialog>
            <ConfirmDialog
              open={moveOpen}
              onOpenChange={(open) => {
                setMoveOpen(open);
                if (!open) setMoveTo(null);
              }}
              trigger={
                <Button variant="outline" size="sm">
                  <FolderInput aria-hidden /> Move to pack…
                </Button>
              }
              destructive={false}
              title={`Move ${count} question${count === 1 ? '' : 's'}`}
              description="They leave this pack's pool and join the target pack's."
              confirmLabel="Move"
              onConfirm={() => {
                if (!moveTo) throw new Error('Choose the target pack.');
                return runBulk('move', moveTo);
              }}
            >
              <SimpleSelect
                ariaLabel="Target pack"
                placeholder={otherPacks.isPending ? 'Loading packs…' : 'Choose a pack'}
                value={moveTo}
                onChange={setMoveTo}
                options={(otherPacks.data?.items ?? [])
                  .filter((p) => p.id !== pack.id)
                  .map((p) => ({ value: p.id, label: `${p.emoji ?? '📦'} ${p.name.en}${p.isActive ? '' : ' (inactive)'}` }))}
                className="w-full"
              />
            </ConfirmDialog>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-text-muted">Tone:</span>
        {QUESTION_TONE_ORDER.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => resetFilters(setTone)(tone === t ? 'all' : t)}
            aria-pressed={tone === t}
            title={QUESTION_TONES[t].hint}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-pill border px-3 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
              tone === t ? 'border-primary bg-primary-soft text-primary-text' : 'border-border bg-surface text-text-muted hover:text-text',
            )}
          >
            <span aria-hidden>{QUESTION_TONES[t].emoji}</span>
            {QUESTION_TONES[t].label}
            <span className="tabular-nums">{toneCounts[t] ?? '…'}</span>
          </button>
        ))}
        <span className="text-xs text-text-muted">active + inactive · click to filter</span>
      </div>

      <DataTable
        {...state.tableProps}
        onSearchChange={(value) => {
          // A new search is a new result set: rows selected under the old one must not stay selected.
          setSelected(new Set());
          state.setSearch(value);
        }}
        columns={columns}
        data={rows}
        rowCount={query.data?.total}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(question) => setSheet({ mode: 'edit', question })}
        getRowId={(q) => q.id}
        searchPlaceholder="Search question text…"
        emptyTitle="No questions"
        emptyDescription={
          type !== 'all' || tone !== 'all' || active !== 'all' || reported !== 'all'
            ? 'Nothing matches these filters.'
            : 'Add questions one by one or import a CSV/JSON file.'
        }
        pageSizeOptions={[25, 50, 100, 200]}
        filters={
          <>
            <SimpleSelect ariaLabel="Type" value={type} options={typeOptions} onChange={resetFilters(setType)} className="h-9" />
            <SimpleSelect<'all' | QuestionTone>
              ariaLabel="Tone"
              value={tone}
              options={[
                { value: 'all', label: 'Any tone' },
                ...QUESTION_TONE_ORDER.map((t) => ({ value: t, label: QUESTION_TONES[t].label })),
              ]}
              onChange={resetFilters(setTone)}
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
              onChange={resetFilters(setActive)}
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
              onChange={resetFilters(setReported)}
              className="h-9"
            />
          </>
        }
        toolbarActions={
          <Button onClick={() => setSheet({ mode: 'create' })}>
            <Plus aria-hidden />
            New question
          </Button>
        }
      />

      <QuestionFormSheet pack={pack} state={sheet} onClose={() => setSheet(null)} />
    </div>
  );
}
