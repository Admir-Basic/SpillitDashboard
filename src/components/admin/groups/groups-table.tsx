'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { Crown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { useAdminListGroups } from '@/api/generated/endpoints/admin-groups/admin-groups';
import type { AdminGroupRow, AdminGroupStatus, AdminListGroupsParams } from '@/api/generated/model';
import { createDataTableColumnHelper, DataTable, useDataTableState } from '@/components/admin/data-table';
import { DateTime, Num } from '@/components/admin/format';
import { StatusBadge, StatusValueBadge } from '@/components/admin/status-badge';
import { EntityLink, FilterSelect } from '@/components/admin/users/common';

const col = createDataTableColumnHelper<AdminGroupRow>();

const SORTS = new Set(['createdAt', 'lastActivityAt', 'memberCount']);

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'deleted', label: 'Deleted' },
] as const satisfies readonly { value: AdminGroupStatus; label: string }[];

const PREMIUM_OPTIONS = [
  { value: 'true', label: 'Premium' },
  { value: 'false', label: 'Not premium' },
] as const;

const LOCALE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'bs', label: 'Bosnian' },
] as const;

export function GroupsTable() {
  const router = useRouter();
  const state = useDataTableState({ sorting: [{ id: 'createdAt', desc: true }] });
  const [status, setStatus] = useState<AdminGroupStatus | undefined>();
  const [premium, setPremium] = useState<'true' | 'false' | undefined>();
  const [locale, setLocale] = useState<'en' | 'bs' | undefined>();

  const params: AdminListGroupsParams = {
    page: state.params.page,
    pageSize: state.params.pageSize,
    q: state.params.q,
    sort: state.params.sort && SORTS.has(state.params.sort) ? (state.params.sort as AdminListGroupsParams['sort']) : undefined,
    order: state.params.order,
    status,
    premium,
    locale,
  };
  const query = useAdminListGroups(params, { query: { placeholderData: keepPreviousData } });

  const columns = useMemo(
    () =>
      col.columns([
        col.accessor('name', {
          header: 'Group',
          cell: (c) => (
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{c.getValue()}</span>
              <span className="font-mono text-xs text-text-muted">#{c.row.original.shortId}</span>
            </div>
          ),
          meta: { className: 'max-w-64' },
        }),
        col.accessor('admin', {
          header: 'Admin',
          cell: (c) => {
            const a = c.getValue();
            return <EntityLink href={`/users/${a.id}`}>{a.nickname ?? 'Admin'}</EntityLink>;
          },
        }),
        col.accessor('memberCount', {
          header: 'Members',
          enableSorting: true,
          cell: (c) => <Num value={c.getValue()} />,
          meta: { align: 'right' },
        }),
        col.accessor('createdAt', { header: 'Created', enableSorting: true, cell: (c) => <DateTime value={c.getValue()} mode="date" /> }),
        col.accessor('lastActivityAt', { header: 'Last activity', enableSorting: true, cell: (c) => <DateTime value={c.getValue()} /> }),
        col.accessor('packsBought', { header: 'Packs', cell: (c) => <Num value={c.getValue()} />, meta: { align: 'right' } }),
        col.accessor('isPremium', {
          header: 'Premium',
          cell: (c) =>
            c.getValue() ? (
              <StatusBadge tone="pink">
                <Crown className="size-3" aria-hidden />
                Premium
              </StatusBadge>
            ) : (
              <span className="text-text-muted">—</span>
            ),
        }),
        col.accessor('locale', { header: 'Lang', cell: (c) => <span className="uppercase">{c.getValue()}</span> }),
        col.accessor('status', { header: 'Status', cell: (c) => <StatusValueBadge status={c.getValue()} /> }),
      ]),
    [],
  );

  return (
    <DataTable
      {...state.tableProps}
      columns={columns}
      data={query.data?.items}
      rowCount={query.data?.total}
      getRowId={(row) => row.id}
      isLoading={query.isPending}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => query.refetch()}
      onRowClick={(row) => router.push(`/groups/${row.id}`)}
      searchPlaceholder="Search name, short ID, invite code, nickname…"
      emptyTitle="No groups found"
      filters={
        <>
          <FilterSelect
            label="Status"
            value={status}
            onChange={(v) => {
              setStatus(v);
              state.resetPage();
            }}
            options={STATUS_OPTIONS}
            allLabel="Any status"
          />
          <FilterSelect
            label="Premium"
            value={premium}
            onChange={(v) => {
              setPremium(v);
              state.resetPage();
            }}
            options={PREMIUM_OPTIONS}
            allLabel="Premium: any"
          />
          <FilterSelect
            label="Language"
            value={locale}
            onChange={(v) => {
              setLocale(v);
              state.resetPage();
            }}
            options={LOCALE_OPTIONS}
            allLabel="Any language"
          />
        </>
      }
    />
  );
}
