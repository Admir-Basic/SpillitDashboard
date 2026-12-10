'use client';

import { Coins, Crown, Link2, Sparkles, UsersRound, Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { isApiError } from '@/api/client';
import { useAdminGetUser } from '@/api/generated/endpoints/admin-users/admin-users';
import type { AdminPurchase, AdminUserDetail } from '@/api/generated/model';
import { DateTime, Money, Num } from '@/components/admin/format';
import { ReportBriefTable } from '@/components/admin/moderation/report-brief-table';
import { PageHeader } from '@/components/admin/page-header';
import { StatCard } from '@/components/admin/stat-card';
import { ErrorState } from '@/components/admin/states';
import { StatusBadge, StatusValueBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { useAdmin } from '@/hooks/use-admin';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  Breadcrumbs,
  CoinDelta,
  DetailSkeleton,
  EntityLink,
  Facts,
  coinReasonLabel,
  humanize,
  IdText,
  PLATFORM_LABELS,
  Section,
  shortId,
  SimpleTable,
  TICKET_STATUS_TONES,
  UserLink,
  YesNo,
} from './common';
import { UserActions } from './user-actions';

export function UserDetail({ id }: { id: string }) {
  const router = useRouter();
  const { can } = useAdmin();
  const finance = can(['ADMIN']);
  const query = useAdminGetUser(id);

  if (query.isPending) return <DetailSkeleton />;
  if (query.isError) {
    const notFound = isApiError(query.error) && (query.error.status === 404 || query.error.status === 400);
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow={<Breadcrumbs items={[{ label: 'Users', href: '/users' }, { label: shortId(id) }]} />} title="User" />
        <ErrorState
          title={notFound ? 'User not found' : "Couldn't load this user"}
          error={notFound ? undefined : query.error}
          className="rounded-card border border-border bg-surface"
          action={
            notFound ? (
              <Button variant="outline" onClick={() => router.push('/users')}>Back to users</Button>
            ) : (
              <Button variant="outline" onClick={() => query.refetch()}>Try again</Button>
            )
          }
        />
      </div>
    );
  }

  const user = query.data;
  const p = user.profile;
  const name = p.displayName || `User ${shortId(p.id)}`;
  const activeGroups = user.groups.filter((g) => !g.leftAt && !g.groupDeleted).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={<Breadcrumbs items={[{ label: 'Users', href: '/users' }, { label: name }]} />}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {name}
            <StatusValueBadge status={p.status} />
            {p.isPremium ? (
              <StatusBadge tone="pink">
                <Crown className="size-3" aria-hidden />
                Premium
              </StatusBadge>
            ) : null}
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-2">
            <IdText id={p.id} full />
            <span>· joined <DateTime value={p.createdAt} mode="date" /></span>
            <span>· last seen <DateTime value={p.lastSeenAt} /></span>
          </span>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <UserActions user={user} />
      </div>

      <div className={cn('grid grid-cols-2 gap-4', finance ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
        <StatCard label="Coin balance" icon={Coins} accent="sun" value={<Num value={p.coinBalance} />} hint={`${formatNumber(p.totalCoinsEarned)} earned in total`} />
        <StatCard label="Groups" icon={UsersRound} accent="primary" value={<Num value={activeGroups} />} hint={`${user.groups.length} incl. left / deleted`} />
        <StatCard label="Referrals" icon={Sparkles} accent="accent" value={<Num value={user.referrals.invited.length} />} hint="users invited" />
        {finance ? <StatCard label="Total spent" icon={Wallet} accent="sky" value={<Money amount={user.totalSpentUsd} />} hint="completed store purchases" /> : null}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Profile">
          <Facts
            items={[
              { label: 'Display name', value: p.displayName ?? <span className="text-text-muted">—</span> },
              { label: 'Language', value: <span className="uppercase">{p.locale}</span> },
              { label: 'Timezone', value: p.timezone },
              { label: '18+ confirmed', value: <YesNo value={p.isAdult} tone="pink" /> },
              {
                label: 'Premium',
                value: p.isPremium ? (
                  <span className="flex items-center gap-2">
                    <StatusBadge tone="pink">Yes</StatusBadge>
                    {p.premiumSource ? <span className="text-text-muted">via {humanize(p.premiumSource)}</span> : null}
                  </span>
                ) : (
                  <span className="text-text-muted">No</span>
                ),
              },
              { label: 'Referral code', value: <span className="font-mono">{p.referralCode}</span> },
              {
                label: 'Sign-in',
                value:
                  p.linkedProviders.length > 0 ? (
                    <span className="flex flex-wrap gap-1">
                      {p.linkedProviders.map((lp) => (
                        <StatusBadge key={lp} tone="info">
                          <Link2 className="size-3" aria-hidden />
                          {humanize(lp)}
                        </StatusBadge>
                      ))}
                    </span>
                  ) : (
                    <span className="text-text-muted">Anonymous (device only)</span>
                  ),
              },
              ...(p.bannedAt ? [{ label: 'Banned', value: <DateTime value={p.bannedAt} className="text-danger" /> }] : []),
              ...(p.deletedAt ? [{ label: 'Deleted', value: <DateTime value={p.deletedAt} /> }] : []),
            ]}
          />
          {user.entitlements.length > 0 ? (
            <div className="mt-5 flex flex-col gap-2">
              <h3 className="text-xs font-semibold tracking-wide text-text-muted uppercase">Premium history</h3>
              <ul className="flex flex-col gap-1.5 text-sm">
                {user.entitlements.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={e.revokedAt ? 'neutral' : 'pink'}>{humanize(e.type)}</StatusBadge>
                    <span className="text-text-muted">via {humanize(e.source)}</span>
                    {e.groupId ? <EntityLink href={`/groups/${e.groupId}`}>group {shortId(e.groupId)}</EntityLink> : null}
                    <span className="text-text-muted">
                      · <DateTime value={e.grantedAt} mode="date" />
                      {e.revokedAt ? (
                        <>
                          {' '}
                          → revoked <DateTime value={e.revokedAt} mode="date" />
                        </>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Section>

        <Section title="Devices" count={user.devices.length} flush>
          <SimpleTable
            rows={user.devices}
            getKey={(d) => d.id}
            empty="No devices registered."
            columns={[
              { header: 'Platform', cell: (d) => PLATFORM_LABELS[d.platform] ?? d.platform },
              { header: 'App', cell: (d) => d.appVersion ?? <span className="text-text-muted">—</span> },
              { header: 'Lang', cell: (d) => <span className="uppercase">{d.locale ?? '—'}</span> },
              { header: 'Push', cell: (d) => <YesNo value={d.hasPushToken} yes="On" no="Off" tone="success" /> },
              { header: 'Last seen', cell: (d) => <DateTime value={d.lastSeenAt} /> },
            ]}
          />
        </Section>
      </div>

      <Section title="Groups" count={user.groups.length} flush>
        <SimpleTable
          rows={user.groups}
          getKey={(g) => g.id}
          empty="Not in any group."
          onRowClick={(g) => router.push(`/groups/${g.id}`)}
          columns={[
            { header: 'Group', cell: (g) => <EntityLink href={`/groups/${g.id}`}>{g.name}</EntityLink> },
            { header: 'Nickname', cell: (g) => g.nickname },
            { header: 'Role', cell: (g) => (g.role === 'ADMIN' ? <StatusBadge tone="primary">Admin</StatusBadge> : 'Member') },
            { header: 'Streak', cell: (g) => <span className="tabular-nums">🔥 {g.streak} <span className="text-text-muted">(best {g.bestStreak})</span></span> },
            { header: 'Joined', cell: (g) => <DateTime value={g.joinedAt} mode="date" /> },
            {
              header: 'State',
              cell: (g) =>
                g.groupDeleted ? (
                  <StatusBadge>Group deleted</StatusBadge>
                ) : g.leftAt ? (
                  <span className="text-text-muted">
                    Left <DateTime value={g.leftAt} mode="date" />
                  </span>
                ) : (
                  <StatusBadge tone="success" dot>Member</StatusBadge>
                ),
            },
          ]}
        />
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Coin ledger" description="Latest 50 movements" count={user.coinLedger.length} flush>
          <SimpleTable
            rows={user.coinLedger}
            getKey={(c) => c.id}
            empty="No coin movements yet."
            columns={[
              { header: 'When', cell: (c) => <DateTime value={c.createdAt} /> },
              { header: 'Reason', cell: (c) => <span>{coinReasonLabel(c.reason)}</span> },
              { header: 'Amount', cell: (c) => <CoinDelta amount={c.amount} />, align: 'right' },
              { header: 'Balance', cell: (c) => <Num value={c.balanceAfter} />, align: 'right' },
            ]}
          />
        </Section>

        <Section title="Support tickets" count={user.tickets.length} flush>
          <SimpleTable
            rows={user.tickets}
            getKey={(t) => t.id}
            empty="No tickets."
            onRowClick={(t) => router.push(`/support/${t.id}`)}
            columns={[
              { header: 'Subject', cell: (t) => <EntityLink href={`/support/${t.id}`}>{t.subject}</EntityLink> },
              { header: 'Category', cell: (t) => humanize(t.category) },
              { header: 'Status', cell: (t) => <StatusValueBadge status={t.status} tones={TICKET_STATUS_TONES} /> },
              { header: 'Last message', cell: (t) => <DateTime value={t.lastMessageAt} /> },
            ]}
          />
        </Section>
      </div>

      {finance && user.purchases ? <PurchasesSection purchases={user.purchases} /> : null}

      <ReportsSection user={user} />

      <Section
        title="Referrals"
        count={user.referrals.invited.length}
        description={
          <>
            Invited by:{' '}
            {user.referrals.invitedBy ? <UserLink user={user.referrals.invitedBy} /> : 'nobody'}
          </>
        }
        flush
      >
          <SimpleTable
            rows={user.referrals.invited}
            getKey={(r) => r.user.id}
            empty="Hasn't invited anyone yet."
            columns={[
              { header: 'User', cell: (r) => <UserLink user={r.user} /> },
              { header: 'Joined', cell: (r) => <DateTime value={r.createdAt} mode="date" /> },
              { header: 'Qualified', cell: (r) => <DateTime value={r.qualifiedAt} mode="date" /> },
              {
                header: 'Reward',
                cell: (r) => (r.rewardedAt ? <StatusBadge tone="success">Rewarded</StatusBadge> : <StatusBadge tone="warning">Pending</StatusBadge>),
              },
            ]}
          />
      </Section>
    </div>
  );
}

function PurchasesSection({ purchases }: { purchases: AdminPurchase[] }) {
  return (
    <Section title="Purchases" count={purchases.length} flush>
      <SimpleTable
        rows={purchases}
        getKey={(p) => p.id}
        empty="No purchases."
        columns={[
          { header: 'When', cell: (p) => <DateTime value={p.createdAt} /> },
          {
            header: 'Product',
            cell: (p) => (
              <span className="flex flex-col">
                <span className="font-medium">{humanize(p.productType)}</span>
                <span className="font-mono text-xs text-text-muted">{p.productId}</span>
              </span>
            ),
          },
          { header: 'Store', cell: (p) => (p.store === 'APP_STORE' ? 'App Store' : 'Google Play') },
          { header: 'Country', cell: (p) => p.country ?? <span className="text-text-muted">—</span> },
          {
            header: 'Price',
            align: 'right',
            cell: (p) => (
              <span className="flex flex-col items-end">
                <Money amount={p.priceUsd} />
                {p.priceAmount !== null && p.currency && p.currency !== 'USD' ? (
                  <Money amount={p.priceAmount} currency={p.currency} className="text-xs text-text-muted" />
                ) : null}
              </span>
            ),
          },
          {
            header: 'Status',
            cell: (p) => <StatusValueBadge status={p.status} tones={{ COMPLETED: 'success', REFUNDED: 'danger' }} />,
          },
        ]}
      />
    </Section>
  );
}

function ReportsSection({ user }: { user: AdminUserDetail }) {
  const [tab, setTab] = useState<'against' | 'by'>(user.reportsAgainst.length > 0 || user.reportsBy.length === 0 ? 'against' : 'by');
  const rows = tab === 'against' ? user.reportsAgainst : user.reportsBy;
  return (
    <Section
      title="Reports"
      description="Resolve open reports in Moderation."
      flush
      actions={
        <div role="tablist" aria-label="Reports" className="inline-flex rounded-pill bg-surface-alt p-1">
          {(
            [
              ['against', `Against this user (${user.reportsAgainst.length})`],
              ['by', `Filed by this user (${user.reportsBy.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                'rounded-pill px-3 py-1 text-xs font-semibold text-text-muted outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-ring',
                tab === key && 'bg-primary text-on-dark hover:text-on-dark',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      <ReportBriefTable
        reports={rows}
        showReporter={tab === 'against'}
        empty={tab === 'against' ? 'Nobody reported this user.' : 'This user has not reported anything.'}
      />
    </Section>
  );
}
