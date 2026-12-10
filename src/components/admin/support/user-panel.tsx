'use client';

import { Check, Copy, ExternalLink, Smartphone, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';

import type { AdminSupportTicketDetail } from '@/api/generated/model';
import { DateTime, Money, Num } from '@/components/admin/format';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { useAdmin } from '@/hooks/use-admin';
import { cn } from '@/lib/utils';
import { humanize, LOCALE_LABELS, PLATFORM_LABELS, shortId } from '@/components/admin/purchases/shared';
import { TicketStatusBadge } from './badges';
import { CATEGORY_LABELS } from './labels';
import { CompensateDialog } from './compensate-dialog';

function Card({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold tracking-wide text-text-muted uppercase">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">{children}</dl>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-text-muted">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </>
  );
}

function CopyId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(id).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="inline-flex items-center gap-1 font-mono text-xs text-text-muted hover:text-text"
      aria-label="Copy user id"
      title={id}
    >
      {shortId(id)}
      {copied ? <Check className="size-3 text-accent-text" aria-hidden /> : <Copy className="size-3" aria-hidden />}
    </button>
  );
}

function deviceValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

/** Right-hand panel on the ticket screen: user, device, groups, coins, purchases (finance), recent tickets. */
export function UserPanel({ detail }: { detail: AdminSupportTicketDetail }) {
  const { can } = useAdmin();
  const { ticket, user, deviceInfo, group } = detail;
  const userName = user?.displayName ?? ticket.userDisplayName ?? 'Unnamed user';
  const deviceEntries = deviceInfo ? Object.entries(deviceInfo) : [];

  return (
    <div className="flex flex-col gap-4">
      {user ? (
        <Card
          title="User"
          actions={
            <Button size="xs" variant="ghost" nativeButton={false} render={<Link href={`/users/${user.id}`} />}>
              Profile
              <ExternalLink aria-hidden />
            </Button>
          }
        >
          <div className="flex items-center gap-3">
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- user avatars come from our storage, any host
              <img src={user.avatarUrl} alt="" className="size-11 rounded-full object-cover" />
            ) : (
              <span className="flex size-11 items-center justify-center rounded-full bg-primary font-display text-lg font-bold text-on-dark uppercase">
                {userName.charAt(0)}
              </span>
            )}
            <div className="flex min-w-0 flex-col gap-1">
              <Link href={`/users/${user.id}`} className="truncate font-display text-base font-bold hover:text-highlight hover:underline">
                {userName}
              </Link>
              <CopyId id={user.id} />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {user.isPremium ? <StatusBadge tone="pink">Premium</StatusBadge> : null}
            {user.bannedAt ? (
              <StatusBadge tone="danger" dot>
                Banned
              </StatusBadge>
            ) : null}
            {user.deletedAt ? <StatusBadge tone="neutral">Deleted</StatusBadge> : null}
          </div>
          <Rows>
            <Row label="Coins">
              <span className="font-display font-bold text-sun-text">
                <Num value={user.coinBalance} />
              </span>
            </Row>
            <Row label="Language">{LOCALE_LABELS[user.locale] ?? user.locale}</Row>
            <Row label="Joined">
              <DateTime value={user.createdAt} mode="date" />
            </Row>
            <Row label="Last seen">
              <DateTime value={user.lastSeenAt} />
            </Row>
            {user.bannedAt ? (
              <Row label="Banned">
                <DateTime value={user.bannedAt} />
              </Row>
            ) : null}
          </Rows>
          {!user.deletedAt ? (
            <div className="flex flex-wrap gap-2">
              <CompensateDialog ticketId={ticket.id} userId={user.id} userName={userName} balance={user.coinBalance} />
            </div>
          ) : null}
        </Card>
      ) : (
        <Card title="Contact">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-full bg-surface-alt text-text-muted">
              <UserRound className="size-5" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="font-medium">{ticket.userId ? 'Deleted account' : 'No app account'}</span>
              {ticket.contactEmail ? (
                <a href={`mailto:${ticket.contactEmail}`} className="truncate text-sm text-highlight hover:underline">
                  {ticket.contactEmail}
                </a>
              ) : (
                <span className="text-sm text-text-muted">No contact email</span>
              )}
            </div>
          </div>
        </Card>
      )}

      <Card title="Ticket">
        <Rows>
          <Row label="Category">{CATEGORY_LABELS[ticket.category]}</Row>
          <Row label="Opened">
            <DateTime value={ticket.createdAt} />
          </Row>
          {user && ticket.contactEmail ? (
            <Row label="Contact">
              <a href={`mailto:${ticket.contactEmail}`} className="text-highlight hover:underline">
                {ticket.contactEmail}
              </a>
            </Row>
          ) : null}
          <Row label="Platform">{ticket.platform ? PLATFORM_LABELS[ticket.platform] : '—'}</Row>
          <Row label="App version">{ticket.appVersion ?? '—'}</Row>
          {deviceEntries.map(([key, value]) => (
            <Row key={key} label={humanize(key.replace(/([a-z])([A-Z])/g, '$1_$2'))}>
              <span className="font-mono text-xs">{deviceValue(value)}</span>
            </Row>
          ))}
          {group ? (
            <Row label="Group">
              <Link href={`/groups/${group.id}`} className="text-highlight hover:underline">
                {group.name}
              </Link>
            </Row>
          ) : null}
          {detail.refType ? (
            <Row label="About">
              <span className="text-xs">
                {humanize(detail.refType)} <span className="font-mono text-text-muted">{detail.refId ? shortId(detail.refId) : ''}</span>
              </span>
            </Row>
          ) : null}
        </Rows>
      </Card>

      {user && user.devices.length > 0 ? (
        <Card title="Devices">
          <ul className="flex flex-col gap-2 text-sm">
            {user.devices.map((d, i) => (
              <li key={`${d.platform}-${i}`} className="flex items-center gap-2">
                <Smartphone className="size-4 shrink-0 text-text-muted" aria-hidden />
                <span className="flex-1">
                  {PLATFORM_LABELS[d.platform] ?? d.platform}
                  {d.appVersion ? <span className="text-text-muted"> · v{d.appVersion}</span> : null}
                </span>
                <DateTime value={d.lastSeenAt} mode="date" className="text-xs text-text-muted" />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {user ? (
        <Card title={`Groups (${user.groups.length})`}>
          {user.groups.length === 0 ? (
            <p className="text-sm text-text-muted">Not in any group.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {user.groups.map((g) => (
                <li key={g.id} className="flex items-center gap-2">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link href={`/groups/${g.id}`} className="truncate font-medium hover:text-highlight hover:underline">
                      {g.name}
                    </Link>
                    <span className="truncate text-xs text-text-muted">
                      as {g.nickname} · {g.memberCount} members
                    </span>
                  </div>
                  {g.isAdmin ? <StatusBadge tone="info">Admin</StatusBadge> : null}
                  {g.isPremium ? <StatusBadge tone="pink">Premium</StatusBadge> : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      {user?.purchases && can(['ADMIN']) ? (
        <Card title="Purchases">
          <Rows>
            <Row label="Purchases">
              <Num value={user.purchases.count} />
            </Row>
            <Row label="Kept revenue">
              <Money amount={user.purchases.totalUsd} />
            </Row>
            <Row label="Refunded">
              <span className={cn(user.purchases.refunded > 0 && 'text-danger')}>
                <Num value={user.purchases.refunded} />
              </span>
            </Row>
          </Rows>
        </Card>
      ) : null}

      {user ? (
        <Card title="Other tickets">
          {user.recentTickets.length === 0 ? (
            <p className="text-sm text-text-muted">No other tickets.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {user.recentTickets.map((t) => (
                <li key={t.id} className="flex items-start gap-2">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link href={`/support/${t.id}`} className="truncate font-medium hover:text-highlight hover:underline">
                      {t.subject}
                    </Link>
                    <span className="text-xs text-text-muted">
                      {CATEGORY_LABELS[t.category]} · <DateTime value={t.createdAt} mode="date" className="text-xs" />
                    </span>
                  </div>
                  <TicketStatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}
    </div>
  );
}
