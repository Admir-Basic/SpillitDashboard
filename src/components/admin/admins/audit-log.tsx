'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Loader2, Search } from 'lucide-react';
import { Fragment, useState } from 'react';

import {
  adminListAuditLogs,
  getAdminListAuditLogsQueryKey,
  useAdminListAdmins,
} from '@/api/generated/endpoints/admin-admins/admin-admins';
import type { AdminListAuditLogsParams, AuditLogItem } from '@/api/generated/model';
import { DateTime } from '@/components/admin/format';
import { JsonDiff, JsonView } from '@/components/admin/json-view';
import { EmptyState, ErrorState } from '@/components/admin/states';
import { StatusBadge, type BadgeTone } from '@/components/admin/status-badge';
import { EntityLink, FilterSelect, IdText, Section } from '@/components/admin/users/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 50;

/** Entities written by the backend's AuditService (entity column). */
const ENTITY_OPTIONS = [
  { value: 'user', label: 'Users' },
  { value: 'group', label: 'Groups' },
  { value: 'report', label: 'Reports' },
  { value: 'message', label: 'Messages' },
  { value: 'pack', label: 'Packs' },
  { value: 'packSection', label: 'Pack sections' },
  { value: 'question', label: 'Questions' },
  { value: 'questionTemplate', label: 'Question templates' },
  { value: 'bannedWord', label: 'Banned words' },
  { value: 'promoCode', label: 'Promo codes' },
  { value: 'broadcast', label: 'Broadcasts' },
  { value: 'appConfig', label: 'App config' },
  { value: 'supportTicket', label: 'Support tickets' },
  { value: 'savedReply', label: 'Saved replies' },
  { value: 'admin', label: 'Admins' },
] as const;

const ENTITY_LINKS: Record<string, (id: string) => string> = {
  user: (id) => `/users/${id}`,
  group: (id) => `/groups/${id}`,
  pack: (id) => `/packs/${id}`,
  supportTicket: (id) => `/support/${id}`,
};

function actionTone(action: string): BadgeTone {
  if (/delete|ban(?!nedWord)|deactivate|revoke|disable|refund/i.test(action)) return 'danger';
  if (/create|add|grant|unban|enable/i.test(action)) return 'success';
  if (/login|password|totp/i.test(action)) return 'info';
  return 'primary';
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function DiffView({ diff }: { diff: unknown }) {
  if (diff === null || diff === undefined) return <p className="text-sm text-text-muted">No details recorded.</p>;
  if (typeof diff === 'object' && !Array.isArray(diff) && 'before' in diff && 'after' in diff) {
    const { before, after, ...rest } = diff as { before: unknown; after: unknown } & Record<string, unknown>;
    return (
      <div className="flex flex-col gap-3">
        <JsonDiff before={before} after={after} />
        {Object.keys(rest).length > 0 ? <JsonView value={rest} maxHeight={240} /> : null}
      </div>
    );
  }
  return <JsonView value={diff} maxHeight={320} />;
}

export function AuditLog() {
  const admins = useAdminListAdmins();
  const [entity, setEntity] = useState<string | undefined>();
  const [adminId, setAdminId] = useState<string | undefined>();
  const [entityIdDraft, setEntityIdDraft] = useState('');
  const entityIdDebounced = useDebouncedValue(entityIdDraft.trim(), 400);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const filters: AdminListAuditLogsParams = {
    entity,
    adminId,
    entityId: entityIdDebounced || undefined,
    limit: PAGE_SIZE,
  };

  const query = useInfiniteQuery({
    // Own suffix: the generated (non-infinite) hook would cache a different shape under the bare key.
    queryKey: [...getAdminListAuditLogsQueryKey(filters), 'infinite'],
    queryFn: ({ pageParam, signal }) => adminListAuditLogs({ ...filters, before: pageParam }, { signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const rows: AuditLogItem[] = query.data?.pages.flatMap((p) => p.items) ?? [];
  const adminOptions = (admins.data?.items ?? []).map((a) => ({ value: a.id, label: a.email }));

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <Section
      title="Audit log"
      description="Every admin action, newest first. Expand a row for the recorded details."
      flush
      actions={
        <>
          {query.isFetching && !query.isFetchingNextPage && !query.isPending ? (
            <Loader2 className="size-4 animate-spin text-text-muted" aria-label="Refreshing" />
          ) : null}
          <FilterSelect label="Entity" value={entity} onChange={setEntity} options={ENTITY_OPTIONS} allLabel="All entities" />
          <FilterSelect label="Admin" value={adminId} onChange={setAdminId} options={adminOptions} allLabel="All admins" />
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <Input
              value={entityIdDraft}
              onChange={(e) => setEntityIdDraft(e.target.value)}
              placeholder="Entity ID"
              aria-label="Filter by entity ID"
              maxLength={64}
              className="h-9 w-56 rounded-pill pl-9 font-mono text-xs"
            />
          </div>
        </>
      }
    >
      {query.isPending ? (
        <div className="flex flex-col gap-2 border-t border-border p-5">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-input" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} action={<Button variant="outline" onClick={() => query.refetch()}>Try again</Button>} />
      ) : rows.length === 0 ? (
        <EmptyState title="No entries" description="Nothing matches these filters." className="border-t border-border" />
      ) : (
        <div className="border-t border-border">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="w-8 px-3" />
                {['When', 'Admin', 'Action', 'Entity'].map((h) => (
                  <TableHead key={h} className="h-10 px-4 text-xs font-semibold tracking-wide text-text-muted uppercase">
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const open = expanded.has(row.id);
                const link = row.entityId && isUuid(row.entityId) ? ENTITY_LINKS[row.entity]?.(row.entityId) : undefined;
                return (
                  <Fragment key={row.id}>
                    <TableRow
                      className={cn('cursor-pointer border-border', open && 'border-b-0 bg-surface-alt/50')}
                      onClick={() => toggle(row.id)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggle(row.id);
                        }
                      }}
                      tabIndex={0}
                      aria-expanded={open}
                    >
                      <TableCell className="px-3 text-text-muted">
                        {open ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
                      </TableCell>
                      <TableCell className="px-4 py-2.5">
                        <DateTime value={row.createdAt} />
                      </TableCell>
                      <TableCell className="px-4 py-2.5">{row.admin.email}</TableCell>
                      <TableCell className="px-4 py-2.5">
                        <StatusBadge tone={actionTone(row.action)} className="font-mono">
                          {row.action}
                        </StatusBadge>
                      </TableCell>
                      <TableCell className="px-4 py-2.5">
                        <span className="flex items-center gap-2">
                          <span className="text-text-muted">{row.entity}</span>
                          {row.entityId ? (
                            link ? (
                              <EntityLink href={link} className="font-mono text-xs">
                                {row.entityId.slice(0, 8)}
                              </EntityLink>
                            ) : (
                              <IdText id={row.entityId} full={!isUuid(row.entityId)} />
                            )
                          ) : null}
                        </span>
                      </TableCell>
                    </TableRow>
                    {open ? (
                      <TableRow className="border-border bg-surface-alt/50 hover:bg-surface-alt/50">
                        <TableCell colSpan={5} className="px-4 pt-0 pb-4 whitespace-normal">
                          <DiffView diff={row.diff} />
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
          <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3 text-sm text-text-muted">
            <span className="tabular-nums">{rows.length} entries</span>
            {query.hasNextPage ? (
              <Button variant="outline" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
                {query.isFetchingNextPage ? <Loader2 className="animate-spin" aria-hidden /> : null}
                Load more
              </Button>
            ) : (
              <span>That&apos;s everything.</span>
            )}
          </div>
        </div>
      )}
    </Section>
  );
}
