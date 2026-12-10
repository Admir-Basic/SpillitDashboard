'use client';

import {
  createColumnHelper,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type OnChangeFn,
  type PaginationState,
  type RowData,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Loader2, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { EmptyState, ErrorState } from './states';

// ─────────────────────────────── Types ───────────────────────────────

export type DataTableColumnMeta = {
  /** Classes for both header and cells (width, alignment…). */
  className?: string;
  /** Right-align numbers / money. */
  align?: 'left' | 'right' | 'center';
};

/** Features used by every dashboard table: server-side pagination + sorting (TanStack Table v9). */
export const dataTableFeatures = tableFeatures({
  rowPaginationFeature,
  rowSortingFeature,
  columnMeta: {} as DataTableColumnMeta,
});
export type DataTableFeatures = typeof dataTableFeatures;

// The column value type varies per column, so the list is typed with `any` (same as TanStack's helper).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DataTableColumn<TData extends RowData> = ColumnDef<DataTableFeatures, TData, any>;

/**
 * Typed column helper. Columns are NOT sortable unless they set `enableSorting: true` (the backend
 * only sorts by a few fields); the sorted column `id` is sent to the API as `sort`.
 *
 * @example
 * const col = createDataTableColumnHelper<AdminUserRow>();
 * const columns = col.columns([
 *   col.accessor('displayName', { header: 'Name' }),
 *   col.accessor('createdAt', { header: 'Joined', enableSorting: true, cell: (c) => <DateTime value={c.getValue()} /> }),
 * ]);
 */
export function createDataTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>();
}

export type { PaginationState, SortingState };

// ─────────────────────────── State helper ───────────────────────────

type DataTableStateOptions = {
  pageSize?: number;
  /** Initial sort, e.g. `[{ id: 'createdAt', desc: true }]`. */
  sorting?: SortingState;
};

/**
 * Table state for server-side lists + the matching backend query params
 * (`page` is 1-based, `pageSize`, `sort`, `order`, `q`). Changing sort or search resets to page 1;
 * call `resetPage()` when your own filters change.
 *
 * @example
 * const state = useDataTableState({ sorting: [{ id: 'createdAt', desc: true }] });
 * const query = useQuery({ queryKey: ['users', state.params, filters], queryFn: () => api.get('/admin/users', { query: { ...state.params, ...filters } }), placeholderData: keepPreviousData });
 * <DataTable {...state.tableProps} columns={columns} data={query.data?.items} rowCount={query.data?.total} … />
 */
export function useDataTableState({ pageSize = 25, sorting: initialSorting = [] }: DataTableStateOptions = {}) {
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize });
  const [sorting, setSortingState] = useState<SortingState>(initialSorting);
  const [search, setSearchState] = useState('');

  const resetPage = useCallback(() => setPagination((p) => (p.pageIndex === 0 ? p : { ...p, pageIndex: 0 })), []);

  const setSorting: OnChangeFn<SortingState> = useCallback(
    (updater) => {
      setSortingState(updater);
      resetPage();
    },
    [resetPage],
  );

  const setSearch = useCallback(
    (value: string) => {
      setSearchState(value);
      resetPage();
    },
    [resetPage],
  );

  const params = useMemo(() => {
    const sort = sorting[0];
    return {
      page: pagination.pageIndex + 1,
      pageSize: pagination.pageSize,
      sort: sort?.id,
      order: sort ? (sort.desc ? 'desc' : 'asc') : undefined,
      q: search.trim() || undefined,
    } as const;
  }, [pagination, sorting, search]);

  return {
    pagination,
    setPagination,
    sorting,
    setSorting,
    search,
    setSearch,
    resetPage,
    params,
    /** Spread into `<DataTable>`. */
    tableProps: {
      pagination,
      onPaginationChange: setPagination,
      sorting,
      onSortingChange: setSorting,
      search,
      onSearchChange: setSearch,
    },
  };
}

// ───────────────────────────── Component ─────────────────────────────

type DataTableProps<TData extends RowData> = {
  columns: DataTableColumn<TData>[];
  /** Current page of rows (already paginated/sorted/filtered by the server). */
  data: TData[] | undefined;
  /** Total rows across all pages (`total` from the API). Omit for cursor lists and pass `hasNextPage`. */
  rowCount?: number;
  /** For lists without a total: whether a next page exists. */
  hasNextPage?: boolean;
  pagination: PaginationState;
  onPaginationChange: OnChangeFn<PaginationState>;
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  /** Show the search box. The callback fires debounced (300 ms). */
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  /** Filter controls (selects, toggles) shown next to search. */
  filters?: ReactNode;
  /** Buttons on the right of the toolbar (export, create…). */
  toolbarActions?: ReactNode;
  onRowClick?: (row: TData) => void;
  getRowId?: (row: TData, index: number) => string;
  /** First load (no data yet) → skeleton rows. */
  isLoading?: boolean;
  /** Background refetch (page change with keepPreviousData) → subtle spinner. */
  isFetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: ReactNode;
  pageSizeOptions?: number[];
  className?: string;
};

const EMPTY: never[] = [];

export function DataTable<TData extends RowData>({
  columns,
  data,
  rowCount,
  hasNextPage,
  pagination,
  onPaginationChange,
  sorting = EMPTY,
  onSortingChange,
  search,
  onSearchChange,
  searchPlaceholder = 'Search…',
  filters,
  toolbarActions,
  onRowClick,
  getRowId,
  isLoading,
  isFetching,
  error,
  onRetry,
  emptyTitle = 'No results',
  emptyDescription,
  pageSizeOptions = [10, 25, 50, 100],
  className,
}: DataTableProps<TData>) {
  const tableColumns = useMemo(
    () => columns.map((column) => ({ enableSorting: false, ...column }) as DataTableColumn<TData>),
    [columns],
  );

  const table = useTable({
    features: dataTableFeatures,
    columns: tableColumns,
    data: data ?? EMPTY,
    getRowId,
    state: { pagination, sorting },
    onPaginationChange,
    onSortingChange: onSortingChange ?? (() => undefined),
    manualPagination: true,
    manualSorting: true,
    rowCount,
    pageCount: rowCount === undefined ? -1 : undefined,
    enableSorting: Boolean(onSortingChange),
    enableMultiSort: false,
    sortDescFirst: true,
    autoResetPageIndex: false,
  });

  const rows = table.getRowModel().rows;
  const columnCount = table.getAllLeafColumns().length;
  const pageCount = rowCount === undefined ? undefined : Math.max(1, Math.ceil(rowCount / pagination.pageSize));
  const canPrev = pagination.pageIndex > 0;
  const canNext = rowCount === undefined ? Boolean(hasNextPage) : pagination.pageIndex + 1 < (pageCount ?? 1);
  const firstRow = pagination.pageIndex * pagination.pageSize + 1;
  const lastRow = pagination.pageIndex * pagination.pageSize + rows.length;
  const showToolbar = onSearchChange || filters || toolbarActions;

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {showToolbar ? (
        <div className="flex flex-wrap items-center gap-2">
          {onSearchChange ? (
            <SearchInput value={search ?? ''} onChange={onSearchChange} placeholder={searchPlaceholder} />
          ) : null}
          {filters}
          <div className="ml-auto flex items-center gap-2">
            {isFetching && !isLoading ? (
              <Loader2 className="size-4 animate-spin text-text-muted" aria-label="Refreshing" />
            ) : null}
            {toolbarActions}
          </div>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-card border border-border bg-surface">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="border-border hover:bg-transparent">
                {group.headers.map((header) => {
                  const meta = header.column.columnDef.meta;
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  const SortIcon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown;
                  return (
                    <TableHead
                      key={header.id}
                      colSpan={header.colSpan}
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                      className={cn(
                        'h-11 px-4 text-xs font-semibold tracking-wide text-text-muted uppercase',
                        alignClass(meta?.align),
                        meta?.className,
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-sm uppercase outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-ring',
                            sorted && 'text-text',
                          )}
                        >
                          <table.FlexRender header={header} />
                          <SortIcon className={cn('size-3.5', !sorted && 'opacity-50')} aria-hidden />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: Math.min(pagination.pageSize, 8) }, (_, i) => (
                <TableRow key={`skeleton-${i}`} className="border-border hover:bg-transparent">
                  {Array.from({ length: columnCount }, (_, j) => (
                    <TableCell key={j} className="px-4 py-3">
                      <Skeleton className="h-4 w-full max-w-40 rounded-input" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columnCount} className="p-0">
                  <ErrorState
                    error={error}
                    action={onRetry ? <Button variant="outline" onClick={onRetry}>Try again</Button> : undefined}
                  />
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columnCount} className="p-0">
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription ?? (search ? 'Try a different search or clear the filters.' : undefined)}
                  />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow
                  key={row.id}
                  className={cn(
                    'border-border',
                    onRowClick && 'cursor-pointer focus-visible:bg-surface-alt focus-visible:outline-none',
                  )}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onRowClick(row.original);
                          }
                        }
                      : undefined
                  }
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  {row.getAllCells().map((cell) => {
                    const meta = cell.column.columnDef.meta;
                    return (
                      <TableCell key={cell.id} className={cn('px-4 py-3', alignClass(meta?.align), meta?.className)}>
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-text-muted">
        <p className="tabular-nums">
          {rows.length > 0
            ? rowCount !== undefined
              ? `${formatNumber(firstRow)}–${formatNumber(lastRow)} of ${formatNumber(rowCount)}`
              : `${formatNumber(firstRow)}–${formatNumber(lastRow)}`
            : rowCount !== undefined && !isLoading
              ? `0 of ${formatNumber(rowCount)}`
              : null}
        </p>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline">Rows</span>
            <Select
              value={String(pagination.pageSize)}
              onValueChange={(value) => onPaginationChange({ pageIndex: 0, pageSize: Number(value) })}
            >
              <SelectTrigger size="sm" className="w-18" aria-label="Rows per page">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <span className="tabular-nums">
            Page {formatNumber(pagination.pageIndex + 1)}
            {pageCount !== undefined ? ` of ${formatNumber(pageCount)}` : ''}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Previous page"
              disabled={!canPrev || isLoading}
              onClick={() => onPaginationChange((p) => ({ ...p, pageIndex: Math.max(0, p.pageIndex - 1) }))}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Next page"
              disabled={!canNext || isLoading}
              onClick={() => onPaginationChange((p) => ({ ...p, pageIndex: p.pageIndex + 1 }))}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function alignClass(align: DataTableColumnMeta['align']) {
  return align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
}

function SearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState(value);
  const debounced = useDebouncedValue(draft, 300);
  const onChangeRef = useRef(onChange);
  const lastSent = useRef(value);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (debounced !== lastSent.current) {
      lastSent.current = debounced;
      onChangeRef.current(debounced);
    }
  }, [debounced]);

  return (
    <div className="relative w-full max-w-xs">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
      <Input
        type="search"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-9 rounded-pill pr-8 pl-9 [&::-webkit-search-cancel-button]:hidden"
      />
      {draft ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setDraft('');
            lastSent.current = '';
            onChangeRef.current('');
          }}
          className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-text-muted hover:bg-surface-alt hover:text-text"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}
