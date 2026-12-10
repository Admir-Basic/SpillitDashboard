'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { useAdminListReports } from '@/api/generated/endpoints/admin-moderation/admin-moderation';
import type { AdminListReportsStatus, AdminListReportsTargetType, AdminReportItem } from '@/api/generated/model';
import { createDataTableColumnHelper, DataTable, useDataTableState } from '@/components/admin/data-table';
import { DateTime } from '@/components/admin/format';
import { StatusBadge, StatusValueBadge } from '@/components/admin/status-badge';
import { FilterSelect, REPORT_STATUS_TONES, UserLink } from '@/components/admin/users/common';
import { ReportReason, TargetTypeBadge } from './report-badges';
import { ReportTargetPreview } from './report-target';
import { ResolveReportDialog } from './resolve-report-dialog';

const col = createDataTableColumnHelper<AdminReportItem>();

const STATUS_OPTIONS = [
  { value: 'OPEN', label: 'Open' },
  { value: 'ACTIONED', label: 'Actioned' },
  { value: 'DISMISSED', label: 'Dismissed' },
] as const satisfies readonly { value: AdminListReportsStatus; label: string }[];

const TARGET_OPTIONS = [
  { value: 'MESSAGE', label: 'Messages' },
  { value: 'QUESTION', label: 'Questions' },
  { value: 'PHOTO', label: 'Photos' },
  { value: 'ANSWER', label: 'Written answers' },
  { value: 'USER', label: 'Users' },
  { value: 'GROUP', label: 'Groups' },
] as const satisfies readonly { value: AdminListReportsTargetType; label: string }[];

export function ReportsQueue() {
  const state = useDataTableState();
  const [status, setStatus] = useState<AdminListReportsStatus | undefined>('OPEN');
  const [targetType, setTargetType] = useState<AdminListReportsTargetType | undefined>();

  const query = useAdminListReports(
    { page: state.params.page, pageSize: state.params.pageSize, status, targetType },
    { query: { placeholderData: keepPreviousData } },
  );

  const columns = useMemo(
    () =>
      col.columns([
        col.accessor('targetType', {
          header: 'Target',
          cell: (c) => {
            const r = c.row.original;
            return (
              <div className="flex flex-col items-start gap-1.5">
                <span className="flex items-center gap-1.5">
                  <TargetTypeBadge type={r.targetType} />
                  {r.openReportsOnTarget > 1 ? (
                    <StatusBadge tone="danger" className="tabular-nums">
                      {r.openReportsOnTarget}× open
                    </StatusBadge>
                  ) : null}
                </span>
                <ReportTargetPreview report={r} />
              </div>
            );
          },
          meta: { className: 'min-w-72 max-w-md whitespace-normal' },
        }),
        col.accessor('reason', {
          header: 'Reason',
          cell: (c) => <ReportReason reason={c.getValue()} />,
          meta: { className: 'max-w-56 whitespace-normal' },
        }),
        col.accessor('reporter', { header: 'Reporter', cell: (c) => <UserLink user={c.getValue()} /> }),
        col.accessor('createdAt', { header: 'Reported', cell: (c) => <DateTime value={c.getValue()} /> }),
        col.accessor('status', {
          header: 'Status',
          cell: (c) => (
            <div className="flex flex-col items-start gap-1">
              <StatusValueBadge status={c.getValue()} tones={REPORT_STATUS_TONES} />
              {c.row.original.resolvedAt ? (
                <span className="text-xs text-text-muted">
                  <DateTime value={c.row.original.resolvedAt} />
                </span>
              ) : null}
            </div>
          ),
        }),
        col.display({
          id: 'actions',
          header: () => <span className="sr-only">Actions</span>,
          cell: (c) => (c.row.original.status === 'OPEN' ? <ResolveReportDialog report={c.row.original} /> : null),
          meta: { align: 'right' },
        }),
      ]),
    [],
  );

  return (
    <DataTable
      pagination={state.pagination}
      onPaginationChange={state.setPagination}
      columns={columns}
      data={query.data?.items}
      rowCount={query.data?.total}
      getRowId={(row) => row.id}
      isLoading={query.isPending}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => query.refetch()}
      emptyTitle={status === 'OPEN' ? 'Queue is clear 🎉' : 'No reports'}
      emptyDescription={status === 'OPEN' ? 'No open reports match these filters.' : 'Try different filters.'}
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
            label="Target"
            value={targetType}
            onChange={(v) => {
              setTargetType(v);
              state.resetPage();
            }}
            options={TARGET_OPTIONS}
            allLabel="All targets"
          />
        </>
      }
    />
  );
}
