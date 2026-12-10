'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { ArrowUpDown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { useAdminListPacks, useAdminListPackSections } from '@/api/generated/endpoints/admin-content/admin-content';
import type { AdminListPacksActive, AdminListPacksMode, AdminListPacksSort, AdminPackListItem } from '@/api/generated/model';
import { createDataTableColumnHelper, DataTable, useDataTableState, type DataTableColumn } from '@/components/admin/data-table';
import { Money, Num } from '@/components/admin/format';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useAdmin } from '@/hooks/use-admin';
import { formatPercent } from '@/lib/format';
import { PACK_MODE_LABELS } from './lib';
import { Coins, PackFlags, PackModeBadge } from './pack-badges';
import { PackReorderDialog } from './pack-reorder-dialog';
import { SimpleSelect } from './simple-select';

const col = createDataTableColumnHelper<AdminPackListItem>();

const SORT_OPTIONS: { value: AdminListPacksSort; label: string }[] = [
  { value: 'order', label: 'App order' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'unlocks', label: 'Most unlocks' },
  { value: '-createdAt', label: 'Newest' },
  { value: 'createdAt', label: 'Oldest' },
];

type ActiveFilter = 'all' | AdminListPacksActive;
type ModeFilter = 'all' | AdminListPacksMode;

/** Packs table (PLAN §10.4) with search, section/mode/status filters, sort and a reorder dialog. */
export function PacksTable() {
  const router = useRouter();
  const { can } = useAdmin();
  const finance = can(['ADMIN']);
  const state = useDataTableState({ pageSize: 50 });
  const [sectionId, setSectionId] = useState<string>('all');
  const [active, setActive] = useState<ActiveFilter>('all');
  const [mode, setMode] = useState<ModeFilter>('all');
  const [sort, setSort] = useState<AdminListPacksSort>('order');
  const [reorderOpen, setReorderOpen] = useState(false);

  const sections = useAdminListPackSections();
  const params = {
    page: state.params.page,
    pageSize: state.params.pageSize,
    q: state.params.q,
    sectionId: sectionId === 'all' ? undefined : sectionId,
    active: active === 'all' ? undefined : active,
    mode: mode === 'all' ? undefined : mode,
    sort,
  };
  const query = useAdminListPacks(params, { query: { placeholderData: keepPreviousData } });

  const columns = useMemo(() => {
    const list: DataTableColumn<AdminPackListItem>[] = [
      col.display({
        id: 'pack',
        header: 'Pack',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-input bg-surface-alt text-xl" aria-hidden>
                {p.emoji ?? '📦'}
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate font-medium">{p.name.en}</span>
                  <PackModeBadge mode={p.mode} />
                </span>
                <span className="truncate text-xs text-text-muted">
                  <span className="font-mono">{p.slug}</span>
                  {p.name.bs ? ` · ${p.name.bs}` : ''}
                </span>
              </div>
            </div>
          );
        },
        meta: { className: 'min-w-56' },
      }),
      col.display({
        id: 'section',
        header: 'Section',
        cell: ({ row }) => row.original.section?.name.en ?? <span className="text-text-muted">—</span>,
      }),
      col.display({
        id: 'price',
        header: 'Price',
        cell: ({ row }) => <Coins value={row.original.priceCoins} />,
        meta: { align: 'right' },
      }),
      col.display({
        id: 'iap',
        header: 'IAP product',
        cell: ({ row }) =>
          row.original.iapProductId ? (
            <span className="font-mono text-xs">{row.original.iapProductId}</span>
          ) : (
            <span className="text-text-muted">—</span>
          ),
      }),
      col.display({
        id: 'questions',
        header: 'Questions',
        cell: ({ row }) => {
          const q = row.original.stats.questions;
          return (
            <span className="tabular-nums">
              <Num value={q.active} />
              <span className="text-text-muted">
                {' '}
                / <Num value={q.total} />
              </span>
            </span>
          );
        },
        meta: { align: 'right' },
      }),
      col.display({
        id: 'unlocks',
        header: 'Unlocks',
        cell: ({ row }) => {
          const u = row.original.stats.unlocks;
          return (
            <Tooltip>
              <TooltipTrigger
                render={<span />}
                className="cursor-default tabular-nums underline decoration-dotted decoration-text-muted/40 underline-offset-4"
              >
                <Num value={u.total} />
              </TooltipTrigger>
              <TooltipContent>
                <span className="flex flex-col tabular-nums">
                  <span>Coins: {u.coins}</span>
                  <span>In-app purchase: {u.iap}</span>
                  <span>Free: {u.free}</span>
                  <span>Promo: {u.promo}</span>
                </span>
              </TooltipContent>
            </Tooltip>
          );
        },
        meta: { align: 'right' },
      }),
    ];
    if (finance) {
      list.push(
        col.display({
          id: 'revenue',
          header: 'Revenue',
          cell: ({ row }) => <Money amount={row.original.stats.revenueUsd} />,
          meta: { align: 'right' },
        }),
      );
    }
    list.push(
      col.display({
        id: 'rating',
        header: 'Rating',
        cell: ({ row }) => {
          const r = row.original.stats.rating;
          return (
            <span className="tabular-nums" title={`👍 ${r.up} · 👎 ${r.down}`}>
              {r.share === null ? <span className="text-text-muted">—</span> : `👍 ${formatPercent(r.share, { fractionDigits: 0 })}`}
            </span>
          );
        },
        meta: { align: 'right' },
      }),
      col.display({
        id: 'flags',
        header: 'Status',
        cell: ({ row }) => <PackFlags pack={row.original} showMode={false} />,
      }),
    );
    return list;
  }, [finance]);

  const sectionOptions = [
    { value: 'all', label: 'All sections' },
    ...(sections.data?.items ?? []).map((s) => ({ value: s.id, label: `${s.emoji ?? ''} ${s.name.en}`.trim() })),
  ];

  return (
    <>
      <DataTable
        {...state.tableProps}
        columns={columns}
        data={query.data?.items}
        rowCount={query.data?.total}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(pack) => router.push(`/packs/${pack.id}`)}
        getRowId={(pack) => pack.id}
        searchPlaceholder="Search name or slug…"
        emptyTitle="No packs"
        pageSizeOptions={[25, 50, 100, 200]}
        filters={
          <>
            <SimpleSelect
              ariaLabel="Section"
              value={sectionId}
              options={sectionOptions}
              onChange={(v) => {
                setSectionId(v);
                state.resetPage();
              }}
              className="h-9"
            />
            <SimpleSelect<ModeFilter>
              ariaLabel="Mode"
              value={mode}
              options={[
                { value: 'all', label: 'All modes' },
                { value: 'DAILY', label: PACK_MODE_LABELS.DAILY },
                { value: 'QUICK', label: PACK_MODE_LABELS.QUICK },
              ]}
              onChange={(v) => {
                setMode(v);
                state.resetPage();
              }}
              className="h-9"
            />
            <SimpleSelect<ActiveFilter>
              ariaLabel="Status"
              value={active}
              options={[
                { value: 'all', label: 'Any status' },
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
              onChange={(v) => {
                setActive(v);
                state.resetPage();
              }}
              className="h-9"
            />
            <SimpleSelect
              ariaLabel="Sort"
              value={sort}
              options={SORT_OPTIONS}
              onChange={(v) => {
                setSort(v);
                state.resetPage();
              }}
              className="h-9"
            />
          </>
        }
        toolbarActions={
          <Button variant="outline" onClick={() => setReorderOpen(true)}>
            <ArrowUpDown aria-hidden />
            Reorder packs
          </Button>
        }
      />
      <PackReorderDialog open={reorderOpen} onOpenChange={setReorderOpen} />
    </>
  );
}
