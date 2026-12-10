'use client';

import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Send, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import {
  getAdminListBroadcastsQueryKey,
  useAdminDeleteBroadcast,
  useAdminListBroadcasts,
  useAdminSendBroadcastNow,
} from '@/api/generated/endpoints/admin-ops/admin-ops';
import type { AdminBroadcast, AdminListBroadcastsStatus } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { createDataTableColumnHelper, DataTable, useDataTableState } from '@/components/admin/data-table';
import { DateTime, Num } from '@/components/admin/format';
import { PageHeader } from '@/components/admin/page-header';
import { StatusBadge, type BadgeTone } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { ANY, apiErrorMessage, OptionSelect, orUndefined } from '@/components/admin/purchases/shared';
import { AudienceSummary } from './audience';
import { SendConfirmDialog } from './send-confirm';

const STATUS_TONES: Record<AdminBroadcast['status'], BadgeTone> = { DRAFT: 'neutral', SCHEDULED: 'info', SENT: 'success' };
const STATUS_LABELS: Record<AdminBroadcast['status'], string> = { DRAFT: 'Draft', SCHEDULED: 'Scheduled', SENT: 'Sent' };

const STATUS_OPTIONS = (['DRAFT', 'SCHEDULED', 'SENT'] as AdminListBroadcastsStatus[]).map((value) => ({ value, label: STATUS_LABELS[value] }));

const CODES: Record<string, string> = {
  INVALID_STATE: 'This broadcast was already sent.',
};

const col = createDataTableColumnHelper<AdminBroadcast>();

/** Push broadcasts (PLAN.md §10.8): list, send now, delete unsent; "New broadcast" → /broadcasts/new. */
export function BroadcastList() {
  const queryClient = useQueryClient();
  const state = useDataTableState({ pageSize: 25 });
  const [status, setStatus] = useState<AdminListBroadcastsStatus | typeof ANY>(ANY);
  const [sending, setSending] = useState<AdminBroadcast | null>(null);
  const [deleting, setDeleting] = useState<AdminBroadcast | null>(null);
  const sendNow = useAdminSendBroadcastNow();
  const remove = useAdminDeleteBroadcast();

  const query = useAdminListBroadcasts(
    { page: state.params.page, pageSize: state.params.pageSize, status: orUndefined(status) },
    // Scheduled broadcasts flip to "sent" on their own (worker) — keep the list fresh.
    { query: { placeholderData: keepPreviousData, refetchInterval: 60_000 } },
  );

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getAdminListBroadcastsQueryKey() });

  const columns = useMemo(
    () =>
      col.columns([
        col.accessor('title', {
          header: 'Push',
          meta: { className: 'w-[34%] min-w-64' },
          cell: (c) => (
            <span className="flex flex-col gap-0.5">
              <span className="font-medium">{c.getValue()}</span>
              <span className="line-clamp-2 text-xs text-text-muted">{c.row.original.body}</span>
            </span>
          ),
        }),
        col.accessor('audience', { header: 'Audience', cell: (c) => <AudienceSummary audience={c.getValue()} /> }),
        col.accessor('status', {
          header: 'Status',
          cell: (c) => (
            <StatusBadge tone={STATUS_TONES[c.getValue()]} dot={c.getValue() === 'SCHEDULED'}>
              {STATUS_LABELS[c.getValue()]}
            </StatusBadge>
          ),
        }),
        col.display({
          id: 'when',
          header: 'Scheduled / sent',
          cell: (c) => {
            const b = c.row.original;
            if (b.sentAt) return <DateTime value={b.sentAt} />;
            if (b.scheduledAt) return <DateTime value={b.scheduledAt} />;
            return <span className="text-text-muted">Not scheduled</span>;
          },
        }),
        col.accessor('sentCount', {
          header: 'Sent to',
          meta: { align: 'right' },
          cell: (c) => (c.row.original.status === 'SENT' ? <Num value={c.getValue()} /> : <span className="text-text-muted">—</span>),
        }),
        col.accessor('createdAt', { header: 'Created', cell: (c) => <DateTime value={c.getValue()} mode="date" /> }),
        col.display({
          id: 'actions',
          header: '',
          meta: { align: 'right' },
          cell: (c) => {
            const b = c.row.original;
            if (b.status === 'SENT') return null;
            return (
              <span className="flex justify-end gap-1">
                <Button size="icon-sm" variant="ghost" aria-label={`Edit ${b.title}`} nativeButton={false} render={<Link href={`/broadcasts/${b.id}`} />}>
                  <Pencil />
                </Button>
                <Button size="sm" variant="outline" onClick={() => setSending(b)}>
                  <Send aria-hidden />
                  Send now
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label={`Delete ${b.title}`} className="text-danger hover:text-danger" onClick={() => setDeleting(b)}>
                  <Trash2 />
                </Button>
              </span>
            );
          },
        }),
      ]),
    [],
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Broadcasts"
        description="Push notifications to an audience of users with push enabled. Send right away, schedule, or keep as a draft."
        actions={
          <Button nativeButton={false} render={<Link href="/broadcasts/new" />}>
            <Plus aria-hidden />
            New broadcast
          </Button>
        }
      />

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
        emptyTitle="No broadcasts"
        emptyDescription={status === ANY ? 'Create the first one with “New broadcast”.' : 'No broadcasts with this status.'}
        filters={
          <OptionSelect
            ariaLabel="Status"
            anyLabel="All statuses"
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

      {sending ? (
        <SendConfirmDialog
          open
          onOpenChange={(open) => !open && setSending(null)}
          title={sending.title}
          body={sending.body}
          audience={sending.audience}
          onConfirm={async () => {
            try {
              const sent = await sendNow.mutateAsync({ broadcastId: sending.id });
              toast.success(`Sent to ${formatNumber(sent.sentCount)} users.`);
            } catch (error) {
              throw new Error(apiErrorMessage(error, CODES));
            } finally {
              await invalidate();
            }
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this broadcast?"
        description={deleting ? `“${deleting.title}” will be removed${deleting.status === 'SCHEDULED' ? ' and won’t be sent' : ''}.` : undefined}
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await remove.mutateAsync({ broadcastId: deleting.id });
            toast.success('Broadcast deleted.');
          } catch (error) {
            throw new Error(apiErrorMessage(error, { INVALID_STATE: 'It was sent in the meantime — sent broadcasts can’t be deleted.' }));
          } finally {
            await invalidate();
          }
        }}
      />
    </div>
  );
}
