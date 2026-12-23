'use client';

import { keepPreviousData, useMutation } from '@tanstack/react-query';
import { Download, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { adminExportPurchases, useAdminListPurchases } from '@/api/generated/endpoints/admin-purchases/admin-purchases';
import type { AdminListPurchasesSort, AdminProductType, AdminPurchaseRow, AdminPurchaseStatus, AdminStore } from '@/api/generated/model';
import { createDataTableColumnHelper, DataTable, useDataTableState } from '@/components/admin/data-table';
import { DateTime, Money } from '@/components/admin/format';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatDateTimeUtc } from '@/lib/format';
import type { Period } from './period';
import {
  ANY,
  apiErrorMessage,
  countryLabel,
  downloadTextFile,
  OptionSelect,
  orUndefined,
  PRODUCT_TYPE_LABELS,
  STORE_LABELS,
} from './shared';

const col = createDataTableColumnHelper<AdminPurchaseRow>();

const columns = col.columns([
  col.accessor('createdAt', {
    id: 'createdAt',
    header: 'Date',
    enableSorting: true,
    cell: (c) => <DateTime value={c.getValue()} />,
  }),
  col.accessor('userDisplayName', {
    header: 'User',
    cell: (c) => (
      <span className="flex flex-col">
        <span className="font-medium">{c.getValue() ?? 'Unnamed user'}</span>
        <span className="font-mono text-xs text-text-muted">{c.row.original.userId.slice(0, 8)}</span>
      </span>
    ),
  }),
  col.accessor('productId', {
    header: 'Product',
    cell: (c) => (
      <span className="flex flex-col gap-1">
        <span className="font-mono text-xs">{c.getValue()}</span>
        <StatusBadge tone="primary">{PRODUCT_TYPE_LABELS[c.row.original.productType] ?? c.row.original.productType}</StatusBadge>
      </span>
    ),
  }),
  col.accessor('store', {
    header: 'Store',
    cell: (c) => STORE_LABELS[c.getValue()] ?? c.getValue(),
  }),
  col.accessor('country', {
    header: 'Country',
    cell: (c) => <span className="whitespace-nowrap">{countryLabel(c.getValue())}</span>,
  }),
  col.accessor('priceUsd', {
    id: 'priceUsd',
    header: 'Price',
    enableSorting: true,
    meta: { align: 'right' },
    cell: (c) => {
      const row = c.row.original;
      return (
        <span className="flex flex-col items-end">
          <Money amount={c.getValue()} className="font-semibold" />
          {row.currency && row.currency !== 'USD' && row.priceAmount !== null ? (
            <Money amount={row.priceAmount} currency={row.currency} className="text-xs text-text-muted" />
          ) : null}
        </span>
      );
    },
  }),
  col.accessor('status', {
    header: 'Status',
    cell: (c) =>
      c.getValue() === 'REFUNDED' ? (
        <Tooltip>
          <TooltipTrigger render={<span />}>
            <StatusBadge tone="danger" dot>
              Refunded
            </StatusBadge>
          </TooltipTrigger>
          <TooltipContent>{c.row.original.refundedAt ? `Refunded ${formatDateTimeUtc(c.row.original.refundedAt)}` : 'Refunded'}</TooltipContent>
        </Tooltip>
      ) : (
        <StatusBadge tone="success" dot>
          Completed
        </StatusBadge>
      ),
  }),
  col.accessor('transactionId', {
    header: 'Transaction',
    cell: (c) => (
      <span className="block max-w-40 truncate font-mono text-xs text-text-muted" title={c.getValue()}>
        {c.getValue()}
      </span>
    ),
  }),
]);

const STATUS_OPTIONS = [
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'REFUNDED', label: 'Refunded' },
] satisfies { value: AdminPurchaseStatus; label: string }[];

const STORE_OPTIONS = Object.entries(STORE_LABELS).map(([value, label]) => ({ value: value as AdminStore, label }));
const PRODUCT_OPTIONS = Object.entries(PRODUCT_TYPE_LABELS).map(([value, label]) => ({ value: value as AdminProductType, label }));

export function TransactionsTab({ period }: { period: Period }) {
  const router = useRouter();
  const state = useDataTableState({ pageSize: 50, sorting: [{ id: 'createdAt', desc: true }] });
  const [status, setStatus] = useState<AdminPurchaseStatus | typeof ANY>(ANY);
  const [store, setStore] = useState<AdminStore | typeof ANY>(ANY);
  const [productType, setProductType] = useState<AdminProductType | typeof ANY>(ANY);

  // A new period is a new result set: go back to the first page (state adjusted during render, no effect).
  const periodKey = `${period.from}|${period.to}`;
  const [seenPeriodKey, setSeenPeriodKey] = useState(periodKey);
  if (seenPeriodKey !== periodKey) {
    setSeenPeriodKey(periodKey);
    state.resetPage();
  }

  const filters = useMemo(() => {
    const sort = state.sorting[0];
    return {
      from: period.from,
      to: period.to,
      status: orUndefined(status),
      store: orUndefined(store),
      productType: orUndefined(productType),
      q: state.params.q,
      sort: (sort ? `${sort.id}_${sort.desc ? 'desc' : 'asc'}` : 'createdAt_desc') as AdminListPurchasesSort,
    };
  }, [period, status, store, productType, state.params.q, state.sorting]);

  const query = useAdminListPurchases(
    { ...filters, page: state.params.page, pageSize: state.params.pageSize },
    { query: { placeholderData: keepPreviousData } },
  );

  const exportMutation = useMutation({
    mutationFn: () => adminExportPurchases(filters),
    onSuccess: (file) => {
      downloadTextFile(file.filename, file.content);
      toast.success(`Exported ${file.rows.toLocaleString('en-GB')} rows.`);
    },
    onError: (error) => toast.error(apiErrorMessage(error, {}, 'Export failed.')),
  });

  function onFilter<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      state.resetPage();
    };
  }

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
      searchPlaceholder="Transaction or product id…"
      onRowClick={(row) => router.push(`/users/${row.userId}`)}
      emptyTitle="No transactions"
      emptyDescription="No purchases match these filters in the selected period."
      filters={
        <>
          <OptionSelect ariaLabel="Status" anyLabel="All statuses" value={status} options={STATUS_OPTIONS} onChange={onFilter(setStatus)} size="sm" />
          <OptionSelect ariaLabel="Store" anyLabel="All stores" value={store} options={STORE_OPTIONS} onChange={onFilter(setStore)} size="sm" />
          <OptionSelect
            ariaLabel="Product type"
            anyLabel="All products"
            value={productType}
            options={PRODUCT_OPTIONS}
            onChange={onFilter(setProductType)}
            size="sm"
          />
        </>
      }
      toolbarActions={
        <Button variant="outline" onClick={() => exportMutation.mutate()} disabled={exportMutation.isPending}>
          {exportMutation.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}
          Export CSV
        </Button>
      }
    />
  );
}
