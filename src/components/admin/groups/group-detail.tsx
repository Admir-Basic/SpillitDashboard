'use client';

import { Crown, Flag, MessageSquareText, Package, UsersRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { isApiError } from '@/api/client';
import { useAdminGetGroup } from '@/api/generated/endpoints/admin-groups/admin-groups';
import { DateTime, Num } from '@/components/admin/format';
import { ReportBriefTable } from '@/components/admin/moderation/report-brief-table';
import { PageHeader } from '@/components/admin/page-header';
import { ToneBadge } from '@/components/admin/questions/question-bits';
import { GROUP_TONE_HINT } from '@/components/admin/questions/question-types';
import { StatCard } from '@/components/admin/stat-card';
import { ErrorState } from '@/components/admin/states';
import { StatusBadge, StatusValueBadge } from '@/components/admin/status-badge';
import {
  Breadcrumbs,
  DetailSkeleton,
  EntityLink,
  Facts,
  humanize,
  IdText,
  Section,
  shortId,
  SimpleTable,
  YesNo,
} from '@/components/admin/users/common';
import { Button } from '@/components/ui/button';
import { useAdmin } from '@/hooks/use-admin';
import { GroupActions } from './group-actions';
import { QuestionResultCard } from './question-results';

const PAID_WITH_TONES = { COINS: 'warning', IAP: 'success', FREE: 'info', PROMO: 'pink' } as const;
const QUESTIONS_STEP = 10;

export function GroupDetail({ id }: { id: string }) {
  const router = useRouter();
  const { can } = useAdmin();
  const canOpenPacks = can(['ADMIN', 'CONTENT']);
  const query = useAdminGetGroup(id);
  const [showMembersLeft, setShowMembersLeft] = useState(false);
  const [questionLimit, setQuestionLimit] = useState(QUESTIONS_STEP);

  if (query.isPending) return <DetailSkeleton />;
  if (query.isError) {
    const notFound = isApiError(query.error) && (query.error.status === 404 || query.error.status === 400);
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow={<Breadcrumbs items={[{ label: 'Groups', href: '/groups' }, { label: shortId(id) }]} />} title="Group" />
        <ErrorState
          title={notFound ? 'Group not found' : "Couldn't load this group"}
          error={notFound ? undefined : query.error}
          className="rounded-card border border-border bg-surface"
          action={
            notFound ? (
              <Button variant="outline" onClick={() => router.push('/groups')}>Back to groups</Button>
            ) : (
              <Button variant="outline" onClick={() => query.refetch()}>Try again</Button>
            )
          }
        />
      </div>
    );
  }

  const detail = query.data;
  const g = detail.group;
  const currentMembers = detail.members.filter((m) => !m.leftAt);
  const members = showMembersLeft ? detail.members : currentMembers;
  const openReports = detail.reports.filter((r) => r.status === 'OPEN').length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={<Breadcrumbs items={[{ label: 'Groups', href: '/groups' }, { label: g.name }]} />}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {g.name}
            <StatusValueBadge status={g.status} />
            {g.isPremium ? (
              <StatusBadge tone="pink">
                <Crown className="size-3" aria-hidden />
                Premium
              </StatusBadge>
            ) : null}
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-2">
            <span className="font-mono text-xs">#{g.shortId}</span>
            <IdText id={g.id} full />
            <span>· created <DateTime value={g.createdAt} mode="date" /></span>
            <span>· last activity <DateTime value={g.lastActivityAt} /></span>
          </span>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <GroupActions detail={detail} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Members" icon={UsersRound} accent="primary" value={<Num value={g.memberCount} />} />
        <StatCard label="Packs" icon={Package} accent="sun" value={<Num value={detail.packs.length} />} hint="unlocked in total" />
        <StatCard label="Recent questions" icon={MessageSquareText} accent="sky" value={<Num value={detail.questions.length} />} />
        <StatCard label="Open reports" icon={Flag} accent="pink" value={<Num value={openReports} />} hint={`${detail.reports.length} in total`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Section title="Settings">
          <Facts
            items={[
              { label: 'Admin', value: <EntityLink href={`/users/${g.admin.id}`}>{g.admin.nickname ?? `User ${shortId(g.admin.id)}`}</EntityLink> },
              { label: 'Language', value: <span className="uppercase">{g.locale}</span> },
              { label: 'Timezone', value: g.timezone },
              { label: 'Daily question', value: <span className="tabular-nums">{g.dailyTime}</span> },
              { label: 'Question days', value: g.questionDays === 'WEEKDAYS' ? 'Weekdays only' : 'Every day' },
              {
                label: 'Tone',
                value: (
                  <span className="flex flex-col items-start gap-0.5">
                    <ToneBadge tone={g.tone} />
                    <span className="text-xs text-text-muted">{GROUP_TONE_HINT[g.tone]}</span>
                  </span>
                ),
              },
              { label: '18+ allowed', value: <YesNo value={g.allowAdult} tone="pink" /> },
              { label: 'Join approval', value: <YesNo value={g.requireApproval} yes="Required" no="Not required" tone="info" /> },
              ...(g.deletedAt ? [{ label: 'Deleted', value: <DateTime value={g.deletedAt} /> }] : []),
            ]}
          />
        </Section>

        <Section
          title="Members"
          count={currentMembers.length}
          flush
          actions={
            detail.members.length > currentMembers.length ? (
              <Button variant="ghost" size="sm" onClick={() => setShowMembersLeft((v) => !v)}>
                {showMembersLeft ? 'Hide former members' : `Show former members (${detail.members.length - currentMembers.length})`}
              </Button>
            ) : null
          }
        >
          <SimpleTable
            rows={members}
            getKey={(m) => m.userId}
            empty="No members."
            onRowClick={(m) => router.push(`/users/${m.userId}`)}
            columns={[
              {
                header: 'Member',
                cell: (m) => (
                  <span className="flex flex-col">
                    <EntityLink href={`/users/${m.userId}`}>{m.nickname}</EntityLink>
                    {m.displayName && m.displayName !== m.nickname ? (
                      <span className="text-xs text-text-muted">{m.displayName}</span>
                    ) : null}
                  </span>
                ),
              },
              { header: 'Role', cell: (m) => (m.role === 'ADMIN' ? <StatusBadge tone="primary">Admin</StatusBadge> : 'Member') },
              {
                header: 'Streak',
                cell: (m) => (
                  <span className="tabular-nums">
                    🔥 {m.streak} <span className="text-text-muted">(best {m.bestStreak})</span>
                  </span>
                ),
              },
              { header: 'Joined', cell: (m) => <DateTime value={m.joinedAt} mode="date" /> },
              {
                header: 'Status',
                cell: (m) =>
                  m.leftAt ? (
                    <span className="text-text-muted">
                      Left <DateTime value={m.leftAt} mode="date" />
                    </span>
                  ) : m.userStatus !== 'active' ? (
                    <StatusValueBadge status={m.userStatus} />
                  ) : (
                    <StatusBadge tone="success" dot>Active</StatusBadge>
                  ),
              },
            ]}
          />
        </Section>
      </div>

      <Section title="Packs" count={detail.packs.length} flush>
        <SimpleTable
          rows={detail.packs}
          getKey={(p) => p.id}
          empty="No packs unlocked yet."
          columns={[
            {
              header: 'Pack',
              cell: (p) => {
                const label = (
                  <>
                    {p.pack.emoji ? <span aria-hidden>{p.pack.emoji} </span> : null}
                    {p.pack.name}
                  </>
                );
                return (
                  <span className="flex flex-col">
                    {canOpenPacks ? <EntityLink href={`/packs/${p.pack.id}`}>{label}</EntityLink> : <span className="font-medium">{label}</span>}
                    <span className="font-mono text-xs text-text-muted">{p.pack.slug}</span>
                  </span>
                );
              },
            },
            {
              header: 'Progress',
              cell: (p) => {
                const played = p.totalQuestions - p.remainingQuestions;
                const pct = p.totalQuestions > 0 ? (played / p.totalQuestions) * 100 : 100;
                return (
                  <span className="flex min-w-36 flex-col gap-1">
                    <span className="text-xs text-text-muted tabular-nums">
                      {p.remainingQuestions} of {p.totalQuestions} left
                    </span>
                    <span className="h-1.5 overflow-hidden rounded-pill bg-surface-alt" aria-hidden>
                      <span className="block h-full rounded-pill bg-highlight" style={{ width: `${pct}%` }} />
                    </span>
                  </span>
                );
              },
            },
            { header: 'Paid with', cell: (p) => <StatusBadge tone={PAID_WITH_TONES[p.paidWith]}>{p.paidWith === 'IAP' ? 'Store' : humanize(p.paidWith)}</StatusBadge> },
            {
              header: 'Bought by',
              cell: (p) =>
                p.boughtBy ? (
                  <EntityLink href={`/users/${p.boughtBy.id}`}>{p.boughtBy.nickname ?? `User ${shortId(p.boughtBy.id)}`}</EntityLink>
                ) : (
                  <span className="text-text-muted">—</span>
                ),
            },
            { header: 'Unlocked', cell: (p) => <DateTime value={p.boughtAt} /> },
          ]}
        />
      </Section>

      <Section
        title="Recent questions"
        count={detail.questions.length}
        description="Aggregate results only — individual votes are never shown."
      >
        {detail.questions.length === 0 ? (
          <p className="py-4 text-center text-sm text-text-muted">No questions played yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="grid gap-3 lg:grid-cols-2">
              {detail.questions.slice(0, questionLimit).map((q) => (
                <QuestionResultCard key={q.id} question={q} />
              ))}
            </div>
            {detail.questions.length > questionLimit ? (
              <Button variant="outline" className="self-center" onClick={() => setQuestionLimit((n) => n + QUESTIONS_STEP)}>
                Show more ({detail.questions.length - questionLimit} left)
              </Button>
            ) : null}
          </div>
        )}
      </Section>

      <Section title="Reports" count={detail.reports.length} description="Reports about this group, its messages, questions and photo challenge photos. Resolve them in Moderation." flush>
        <ReportBriefTable reports={detail.reports} empty="No reports for this group." />
      </Section>
    </div>
  );
}
