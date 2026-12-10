'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { Crown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { useAdminListUsers } from '@/api/generated/endpoints/admin-users/admin-users';
import type { AdminListUsersParams, AdminPlatform, AdminUserRow, AdminUserStatus } from '@/api/generated/model';
import { createDataTableColumnHelper, DataTable, useDataTableState } from '@/components/admin/data-table';
import { DateTime, Money, Num } from '@/components/admin/format';
import { StatusBadge, StatusValueBadge } from '@/components/admin/status-badge';
import { useAdmin } from '@/hooks/use-admin';
import { FilterSelect, IdText, PlatformBadges } from './common';

const col = createDataTableColumnHelper<AdminUserRow>();

const SORTS = new Set(['createdAt', 'lastSeenAt', 'coinBalance']);

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'banned', label: 'Banned' },
  { value: 'deleted', label: 'Deleted' },
] as const satisfies readonly { value: AdminUserStatus; label: string }[];

const PREMIUM_OPTIONS = [
  { value: 'true', label: 'Premium' },
  { value: 'false', label: 'Not premium' },
] as const;

const PLATFORM_OPTIONS = [
  { value: 'IOS', label: 'iOS' },
  { value: 'ANDROID', label: 'Android' },
  { value: 'WEB', label: 'Web' },
] as const satisfies readonly { value: AdminPlatform; label: string }[];

export function UsersTable() {
  const router = useRouter();
  const { can } = useAdmin();
  const finance = can(['ADMIN']);
  const state = useDataTableState({ sorting: [{ id: 'createdAt', desc: true }] });
  const [status, setStatus] = useState<AdminUserStatus | undefined>();
  const [premium, setPremium] = useState<'true' | 'false' | undefined>();
  const [platform, setPlatform] = useState<AdminPlatform | undefined>();

  const params: AdminListUsersParams = {
    page: state.params.page,
    pageSize: state.params.pageSize,
    q: state.params.q,
    sort: state.params.sort && SORTS.has(state.params.sort) ? (state.params.sort as AdminListUsersParams['sort']) : undefined,
    order: state.params.order,
    status,
    premium,
    platform,
  };
  const query = useAdminListUsers(params, { query: { placeholderData: keepPreviousData } });

  const columns = useMemo(
    () =>
      col.columns([
        col.accessor('displayName', {
          header: 'User',
          cell: (c) => {
            const u = c.row.original;
            return (
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{u.displayName || <span className="text-text-muted">No name</span>}</span>
                <span className="flex items-center gap-1.5 truncate text-xs text-text-muted">
                  <IdText id={u.id} />
                  {u.nicknames.length > 0 ? <span className="truncate">· {u.nicknames.slice(0, 3).join(', ')}</span> : null}
                </span>
              </div>
            );
          },
          meta: { className: 'max-w-72' },
        }),
        col.accessor('platforms', { header: 'Platform', cell: (c) => <PlatformBadges platforms={c.getValue()} /> }),
        col.accessor('locale', { header: 'Lang', cell: (c) => <span className="uppercase">{c.getValue()}</span> }),
        col.accessor('createdAt', {
          header: 'Joined',
          enableSorting: true,
          cell: (c) => <DateTime value={c.getValue()} mode="date" />,
        }),
        col.accessor('lastSeenAt', {
          header: 'Last seen',
          enableSorting: true,
          cell: (c) => <DateTime value={c.getValue()} />,
        }),
        col.accessor('groupsCount', { header: 'Groups', cell: (c) => <Num value={c.getValue()} />, meta: { align: 'right' } }),
        col.accessor('coinBalance', {
          header: 'Coins',
          enableSorting: true,
          cell: (c) => <Num value={c.getValue()} className="text-sun-text" />,
          meta: { align: 'right' },
        }),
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
        ...(finance
          ? [
              col.accessor('totalSpentUsd', {
                header: 'Spent',
                cell: (c) => <Money amount={c.getValue()} />,
                meta: { align: 'right' as const },
              }),
            ]
          : []),
        col.accessor('status', { header: 'Status', cell: (c) => <StatusValueBadge status={c.getValue()} /> }),
      ]),
    [finance],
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
      onRowClick={(row) => router.push(`/users/${row.id}`)}
      searchPlaceholder="Search name, nickname, ID, referral code…"
      emptyTitle="No users found"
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
            label="Platform"
            value={platform}
            onChange={(v) => {
              setPlatform(v);
              state.resetPage();
            }}
            options={PLATFORM_OPTIONS}
            allLabel="Any platform"
          />
        </>
      }
    />
  );
}
