import { EyeOff, MessageCircle, Vote } from 'lucide-react';

import type { AdminGroupDetailQuestionsItem } from '@/api/generated/model';
import { CHART_COLORS } from '@/components/admin/chart-card';
import { DateTime } from '@/components/admin/format';
import { StatusBadge, StatusValueBadge, type BadgeTone } from '@/components/admin/status-badge';
import { QUESTION_STATUS_TONES, questionSourceLabel, questionTypeLabel } from '@/components/admin/users/common';
import { formatNumber } from '@/lib/format';

const SOURCE_TONES: Partial<Record<AdminGroupDetailQuestionsItem['source'], BadgeTone>> = {
  CUSTOM: 'pink',
  PACK: 'primary',
  QUICK: 'info',
  AI: 'warning',
};

/** One played question with aggregate per-option counts (never who voted for what). */
export function QuestionResultCard({ question: q }: { question: AdminGroupDetailQuestionsItem }) {
  const r = q.results;
  return (
    <article className="flex flex-col gap-3 rounded-input border border-border bg-surface-alt/40 p-4">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="font-semibold text-text">
          <DateTime value={q.forDate} mode="date" />
        </span>
        <StatusValueBadge status={q.status} tones={QUESTION_STATUS_TONES} />
        <StatusBadge tone={SOURCE_TONES[q.source] ?? 'neutral'}>
          {questionSourceLabel(q.source, q.packSlug)}
        </StatusBadge>
        <StatusBadge>{questionTypeLabel(q.type)}</StatusBadge>
        {q.isAnonymous ? <StatusBadge tone="info">Anonymous</StatusBadge> : null}
        <span className="ml-auto flex items-center gap-3 text-text-muted">
          <span className="flex items-center gap-1" title="Answers">
            <Vote className="size-3.5" aria-hidden />
            {formatNumber(q.answersCount)}
          </span>
          <span className="flex items-center gap-1" title="Chat messages">
            <MessageCircle className="size-3.5" aria-hidden />
            {formatNumber(q.messagesCount)}
          </span>
        </span>
      </div>

      <p className="font-display text-base font-bold text-balance">{q.text}</p>

      {r.hidden || r.options.length === 0 ? (
        <p className="flex items-center gap-1.5 text-xs text-text-muted">
          <EyeOff className="size-3.5" aria-hidden />
          {q.type === 'TEAMS'
            ? `Team split — ${formatNumber(r.totalVotes)} answers, no per-option results.`
            : q.type === 'WRITE'
              ? `Written answers — ${formatNumber(r.totalVotes)} so far; the texts are only visible to group members (reported ones in Moderation).`
              : r.totalVotes === 0
              ? 'No votes yet.'
              : `Hidden — anonymous question below the minimum number of votes (${formatNumber(r.totalVotes)} so far).`}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {r.options.map((o, i) => (
            <li key={o.key} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{o.label}</span>
                <span className="shrink-0 text-xs text-text-muted tabular-nums">
                  {formatNumber(o.votes)} · <span className="font-semibold text-text">{o.percent}%</span>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-pill bg-surface-alt" aria-hidden>
                <div
                  className="h-full rounded-pill"
                  style={{ width: `${Math.max(0, Math.min(100, o.percent))}%`, background: CHART_COLORS[i % CHART_COLORS.length] }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
