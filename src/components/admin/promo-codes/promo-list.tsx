'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useAdminListPromoCodes } from '@/api/generated/endpoints/admin-promo-codes/admin-promo-codes';
import type { AdminListPromoCodesStatus, AdminPromoCode } from '@/api/generated/model';
import { createDataTableColumnHelper, DataTable, useDataTableState } from '@/components/admin/data-table';
import { DateTime } from '@/components/admin/format';
import { PageHeader } from '@/components/admin/page-header';
import { ANY, OptionSelect, orUndefined } from '@/components/admin/purchases/shared';
import { CreatePromoDialog } from './create-promo-dialog';
import { CopyCode, PromoRewards, PromoStatusBadge, UsageBar } from './promo-bits';

const col = createDataTableColumnHelper<AdminPromoCode>();

const columns = col.columns([
  col.accessor('code', { header: 'Code', cell: (c) => <CopyCode code={c.getValue()} /> }),
  col.display({ id: 'gives', header: 'Gives', cell: (c) => <PromoRewards promo={c.row.original} /> }),
  col.accessor('usedCount', {
    header: 'Used',
    cell: (c) => <UsageBar used={c.getValue()} max={c.row.original.maxUses} />,
  }),
  col.accessor('expiresAt', {
    header: 'Expires',
    cell: (c) => (c.getValue() ? <DateTime value={c.getValue()} /> : <span className="text-text-muted">Never</span>),
  }),
  col.display({ id: 'status', header: 'Status', cell: (c) => <PromoStatusBadge promo={c.row.original} /> }),
  col.accessor('createdAt', { header: 'Created', cell: (c) => <DateTime value={c.getValue()} mode="date" /> }),
]);

const STATUS_OPTIONS: { value: AdminListPromoCodesStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Expired / used up' },
];

/** Promo codes (PLAN.md §7.1, §10.8): list, create; row → detail (edit, redemptions, delete). */
export function PromoList() {
  const router = useRouter();
  const state = useDataTableState({ pageSize: 25 });
  const [status, setStatus] = useState<AdminListPromoCodesStatus | typeof ANY>(ANY);

  const query = useAdminListPromoCodes(
    { page: state.params.page, pageSize: state.params.pageSize, q: state.params.q, status: orUndefined(status) },
    { query: { placeholderData: keepPreviousData } },
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Promo codes"
        description="Codes users redeem in the app for coins, a pack or premium. Each user can redeem a code once."
        actions={<CreatePromoDialog />}
      />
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
        searchPlaceholder="Search code…"
        onRowClick={(row) => router.push(`/promo-codes/${row.id}`)}
        emptyTitle="No promo codes"
        emptyDescription={state.search || status !== ANY ? 'Try a different search or clear the filter.' : 'Create the first one with “New promo code”.'}
        filters={
          <OptionSelect
            ariaLabel="Status"
            anyLabel="All codes"
            value={status}
            options={STATUS_OPTIONS}
            onChange={(value) => {
              setStatus(value);
              state.resetPage();
            }}
            size="sm"
          />
        }
      />
    </div>
  );
}
