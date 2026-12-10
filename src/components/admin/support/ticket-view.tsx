'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';

import { getAdminListTicketsQueryKey, useAdminGetTicket } from '@/api/generated/endpoints/admin-support/admin-support';
import { DateTime } from '@/components/admin/format';
import { PageHeader } from '@/components/admin/page-header';
import { ErrorState } from '@/components/admin/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { isApiError } from '@/api/client';
import { PLATFORM_LABELS, shortId } from '@/components/admin/purchases/shared';
import { TicketCategoryBadge, TicketPriorityBadge, TicketStatusBadge } from './badges';
import { Composer } from './composer';
import { TicketControls } from './ticket-controls';
import { Thread } from './thread';
import { UserPanel } from './user-panel';

const REFRESH_MS = 15_000;

/** Ticket screen (PLAN.md §10.6): thread + composer, status/priority/assignee, user side panel. */
export function TicketView() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const query = useAdminGetTicket(id, {
    query: { refetchInterval: REFRESH_MS, refetchIntervalInBackground: false, refetchOnWindowFocus: true },
  });

  // Opening the ticket marks the user's messages as read → refresh the inbox unread markers.
  const opened = query.isSuccess;
  useEffect(() => {
    if (opened) void queryClient.invalidateQueries({ queryKey: getAdminListTicketsQueryKey() });
  }, [opened, queryClient]);

  const backLink = (
    <Link href="/support" className="inline-flex items-center gap-1 hover:text-text">
      <ChevronLeft className="size-4" aria-hidden />
      Support
    </Link>
  );

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-6" aria-busy>
        <div className="flex flex-col gap-2">
          <div className="text-sm text-text-muted">{backLink}</div>
          <Skeleton className="h-9 w-96 max-w-full rounded-input" />
          <Skeleton className="h-5 w-72 rounded-input" />
        </div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex flex-col gap-4">
            <Skeleton className="h-16 rounded-card" />
            <Skeleton className="h-96 rounded-card" />
            <Skeleton className="h-44 rounded-card" />
          </div>
          <Skeleton className="h-[520px] rounded-card" />
        </div>
      </div>
    );
  }

  if (query.isError) {
    const notFound = isApiError(query.error) && query.error.status === 404;
    return (
      <div className="flex flex-col gap-6">
        <div className="text-sm text-text-muted">{backLink}</div>
        <ErrorState
          title={notFound ? 'Ticket not found' : "Couldn't load the ticket"}
          error={query.error}
          action={
            notFound ? (
              <Button nativeButton={false} render={<Link href="/support" />}>
                Back to inbox
              </Button>
            ) : (
              <Button variant="outline" onClick={() => query.refetch()}>
                Try again
              </Button>
            )
          }
        />
      </div>
    );
  }

  const detail = query.data;
  const { ticket } = detail;
  const userName = detail.user?.displayName ?? ticket.userDisplayName ?? ticket.contactEmail ?? 'User';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-2">
            {backLink}
            <span aria-hidden>/</span>
            <span className="font-mono text-xs">#{shortId(ticket.id)}</span>
          </span>
        }
        title={ticket.subject}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{userName}</span>
            <span aria-hidden>·</span>
            <span>
              opened <DateTime value={ticket.createdAt} />
            </span>
            {ticket.platform ? (
              <>
                <span aria-hidden>·</span>
                <span>
                  {PLATFORM_LABELS[ticket.platform]}
                  {ticket.appVersion ? ` v${ticket.appVersion}` : ''}
                </span>
              </>
            ) : null}
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <TicketCategoryBadge category={ticket.category} />
            <TicketPriorityBadge priority={ticket.priority} />
            <TicketStatusBadge status={ticket.status} />
            <Button variant="ghost" size="icon-sm" aria-label="Refresh" onClick={() => query.refetch()} disabled={query.isFetching}>
              <RefreshCw className={query.isFetching ? 'animate-spin' : undefined} />
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <TicketControls ticket={ticket} />
          <section className="rounded-card border border-border bg-surface p-4">
            <Thread messages={detail.messages} userName={userName} />
          </section>
          <Composer ticketId={ticket.id} hasAppUser={Boolean(detail.user && !detail.user.deletedAt)} contactEmail={ticket.contactEmail} />
        </div>
        <aside>
          <UserPanel detail={detail} />
        </aside>
      </div>
    </div>
  );
}
