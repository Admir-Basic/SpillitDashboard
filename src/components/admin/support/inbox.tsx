'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { Lock, MessageSquareText } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { useAdminListTickets } from '@/api/generated/endpoints/admin-support/admin-support';
import type {
  AdminListTicketsParams,
  AdminListTicketsSort,
  AdminSupportTicket,
  AdminSupportTicketPageStatusCounts,
  AdminTicketCategory,
  AdminTicketPriority,
  AdminTicketStatus,
  Platform,
} from '@/api/generated/model';
import { createDataTableColumnHelper, DataTable, useDataTableState } from '@/components/admin/data-table';
import { DateTime } from '@/components/admin/format';
import { PageHeader } from '@/components/admin/page-header';
import { StatusBadge } from '@/components/admin/status-badge';
import { useAdmin } from '@/hooks/use-admin';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ANY, OptionSelect, orUndefined, PLATFORM_LABELS } from '@/components/admin/purchases/shared';
import { useAssignableAdmins } from './assignees';
import { TicketCategoryBadge, TicketPriorityBadge, TicketStatusBadge } from './badges';
import { CATEGORY_LABELS, PRIORITY_LABELS, PRIORITY_ORDER, STATUS_LABELS, STATUS_ORDER } from './labels';
import { SavedRepliesDialog } from './saved-replies-dialog';

type StatusTab = AdminTicketStatus | 'ALL';
type AssigneeFilter = typeof ANY | 'me' | 'unassigned' | 'assigned' | `admin:${string}`;

const col = createDataTableColumnHelper<AdminSupportTicket>();

function lastMessagePreview(ticket: AdminSupportTicket): string | null {
  const m = ticket.lastMessage;
  if (!m) return null;
  const who = m.internal ? 'Note' : m.authorType === 'USER' ? null : m.authorType === 'SYSTEM' ? 'System' : (m.authorEmail?.split('@')[0] ?? 'Support');
  const text = m.text.replace(/\s+/g, ' ').trim();
  return who ? `${who}: ${text}` : text;
}

const columns = col.columns([
  col.accessor('subject', {
    header: 'Ticket',
    meta: { className: 'w-[38%] min-w-72' },
    cell: (c) => {
      const t = c.row.original;
      const unread = t.unreadCount > 0;
      const preview = lastMessagePreview(t);
      return (
        <div className="flex items-start gap-2.5">
          <span
            aria-label={unread ? `${t.unreadCount} unread` : undefined}
            className={cn('mt-1.5 size-2 shrink-0 rounded-full', unread ? 'bg-pink' : 'bg-transparent')}
          />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center gap-2">
              <span className={cn('truncate', unread ? 'font-bold text-text' : 'font-medium text-text')}>{t.subject}</span>
              {unread ? <StatusBadge tone="pink" className="h-5 px-1.5">{formatNumber(t.unreadCount)}</StatusBadge> : null}
            </span>
            {preview ? (
              <span className={cn('flex items-center gap-1 truncate text-xs', unread ? 'text-text' : 'text-text-muted')}>
                {t.lastMessage?.internal ? <Lock className="size-3 shrink-0 text-sun-text" aria-hidden /> : null}
                <span className="truncate">{preview}</span>
              </span>
            ) : null}
          </div>
        </div>
      );
    },
  }),
  col.accessor('userDisplayName', {
    header: 'From',
    cell: (c) => {
      const t = c.row.original;
      return (
        <span className="flex flex-col">
          <span className="max-w-44 truncate font-medium">{t.userDisplayName ?? t.contactEmail ?? 'Anonymous'}</span>
          <span className="text-xs text-text-muted">
            {[t.platform ? PLATFORM_LABELS[t.platform] : null, t.appVersion ? `v${t.appVersion}` : null].filter(Boolean).join(' · ') || '—'}
          </span>
        </span>
      );
    },
  }),
  col.accessor('category', { header: 'Category', cell: (c) => <TicketCategoryBadge category={c.getValue()} /> }),
  col.accessor('priority', { header: 'Priority', cell: (c) => <TicketPriorityBadge priority={c.getValue()} /> }),
  col.accessor('status', { header: 'Status', cell: (c) => <TicketStatusBadge status={c.getValue()} /> }),
  col.accessor('assignedAdminEmail', {
    header: 'Assignee',
    cell: (c) => (c.getValue() ? <span className="block max-w-40 truncate">{c.getValue()}</span> : <span className="text-text-muted">Unassigned</span>),
  }),
  col.accessor('lastMessageAt', {
    id: 'lastMessageAt',
    header: 'Last message',
    enableSorting: true,
    cell: (c) => <DateTime value={c.getValue()} />,
  }),
  col.accessor('createdAt', {
    id: 'createdAt',
    header: 'Opened',
    enableSorting: true,
    cell: (c) => <DateTime value={c.getValue()} mode="date" />,
  }),
]);

const CATEGORY_OPTIONS = (Object.keys(CATEGORY_LABELS) as AdminTicketCategory[]).map((value) => ({ value, label: CATEGORY_LABELS[value] }));
const PRIORITY_OPTIONS = PRIORITY_ORDER.map((value) => ({ value, label: PRIORITY_LABELS[value] }));
const PLATFORM_OPTIONS = (['IOS', 'ANDROID', 'WEB'] as Platform[]).map((value) => ({ value, label: PLATFORM_LABELS[value] }));

/** Support inbox (PLAN.md §10.6): status tabs, filters, search, newest activity first, unread markers. */
export function SupportInbox() {
  const router = useRouter();
  const { admin } = useAdmin();
  const { admins } = useAssignableAdmins();
  const state = useDataTableState({ pageSize: 25, sorting: [{ id: 'lastMessageAt', desc: true }] });

  const [status, setStatus] = useState<StatusTab>('OPEN');
  const [category, setCategory] = useState<AdminTicketCategory | typeof ANY>(ANY);
  const [platform, setPlatform] = useState<Platform | typeof ANY>(ANY);
  const [priority, setPriority] = useState<AdminTicketPriority | typeof ANY>(ANY);
  const [assignee, setAssignee] = useState<AssigneeFilter>(ANY);

  const params = useMemo<AdminListTicketsParams>(() => {
    const sort = state.sorting[0];
    const p: AdminListTicketsParams = {
      status: status === 'ALL' ? undefined : status,
      category: orUndefined(category),
      platform: orUndefined(platform),
      priority: orUndefined(priority),
      q: state.params.q,
      sort: (sort ? `${sort.id}_${sort.desc ? 'desc' : 'asc'}` : 'lastMessageAt_desc') as AdminListTicketsSort,
      page: state.params.page,
      pageSize: state.params.pageSize,
    };
    if (assignee === 'me' && admin) p.assignedAdminId = admin.id;
    else if (assignee === 'unassigned') p.unassigned = 'true';
    else if (assignee === 'assigned') p.unassigned = 'false';
    else if (assignee.startsWith('admin:')) p.assignedAdminId = assignee.slice('admin:'.length);
    return p;
  }, [status, category, platform, priority, assignee, admin, state.params, state.sorting]);

  const query = useAdminListTickets(params, {
    query: { placeholderData: keepPreviousData, refetchInterval: 30_000, enabled: assignee !== 'me' || Boolean(admin) },
  });

  // keepPreviousData keeps the last counts while a new filter loads.
  const counts: AdminSupportTicketPageStatusCounts | undefined = query.data?.statusCounts;

  const assigneeOptions = useMemo(() => {
    const options: { value: AssigneeFilter; label: string }[] = [
      { value: 'me', label: 'Assigned to me' },
      { value: 'unassigned', label: 'Unassigned' },
      { value: 'assigned', label: 'Assigned to anyone' },
    ];
    for (const a of admins ?? []) {
      if (a.id !== admin?.id) options.push({ value: `admin:${a.id}`, label: a.email });
    }
    return options;
  }, [admins, admin?.id]);

  function onFilter<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      state.resetPage();
    };
  }

  const tabs: { value: StatusTab; label: string; count?: number }[] = [
    ...STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABELS[s], count: counts?.[s] })),
    { value: 'ALL', label: 'All', count: counts ? STATUS_ORDER.reduce((sum, s) => sum + counts[s], 0) : undefined },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Support"
        description="Tickets from the app. Replies go to the user as a push and show up in Settings → My tickets; internal notes stay here."
        actions={<SavedRepliesDialog />}
      />

      <div role="tablist" aria-label="Ticket status" className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = status === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onFilter(setStatus)(tab.value)}
              className={cn(
                'inline-flex h-9 items-center gap-2 rounded-pill border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                active ? 'border-primary bg-primary text-on-dark' : 'border-border bg-surface text-text-muted hover:bg-surface-alt hover:text-text',
              )}
            >
              {tab.label}
              {tab.count !== undefined ? (
                <span
                  className={cn(
                    'rounded-pill px-1.5 text-xs font-semibold tabular-nums',
                    active ? 'bg-on-dark/20 text-on-dark' : 'bg-surface-alt text-text-muted',
                  )}
                >
                  {formatNumber(tab.count)}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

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
        searchPlaceholder="Subject, email, name or ticket/user id…"
        onRowClick={(row) => router.push(`/support/${row.id}`)}
        emptyTitle={status === 'OPEN' ? 'Inbox zero 🎉' : 'No tickets'}
        emptyDescription={status === 'OPEN' ? 'No open tickets match these filters.' : 'No tickets match these filters.'}
        filters={
          <>
            <OptionSelect ariaLabel="Category" anyLabel="All categories" value={category} options={CATEGORY_OPTIONS} onChange={onFilter(setCategory)} size="sm" />
            <OptionSelect ariaLabel="Platform" anyLabel="All platforms" value={platform} options={PLATFORM_OPTIONS} onChange={onFilter(setPlatform)} size="sm" />
            <OptionSelect ariaLabel="Priority" anyLabel="Any priority" value={priority} options={PRIORITY_OPTIONS} onChange={onFilter(setPriority)} size="sm" />
            <OptionSelect
              ariaLabel="Assignee"
              anyLabel="Anyone"
              value={assignee}
              options={assigneeOptions}
              onChange={onFilter(setAssignee)}
              size="sm"
              className="max-w-56"
            />
          </>
        }
        toolbarActions={
          <span className="hidden items-center gap-1.5 text-xs text-text-muted lg:inline-flex">
            <MessageSquareText className="size-3.5" aria-hidden />
            Auto-refreshes every 30 s
          </span>
        }
      />
    </div>
  );
}
