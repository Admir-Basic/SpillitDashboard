import type { AdminQuestionType, QuestionTone } from '@/api/generated/model';
import { StatusBadge } from '@/components/admin/status-badge';
import { formatPercent } from '@/lib/format';
import { QUESTION_TONES, QUESTION_TYPES } from './question-types';

export function TypeBadge({ type }: { type: AdminQuestionType }) {
  const meta = QUESTION_TYPES[type];
  return <StatusBadge tone={meta?.tone ?? 'neutral'}>{meta?.label ?? type}</StatusBadge>;
}

/** Question / group tone chip (PLAN §5.4). */
export function ToneBadge({ tone }: { tone: QuestionTone }) {
  const meta = QUESTION_TONES[tone];
  if (!meta) return <StatusBadge>{tone}</StatusBadge>;
  return (
    <StatusBadge tone={meta.tone}>
      <span aria-hidden>{meta.emoji}</span>
      {meta.label}
    </StatusBadge>
  );
}

/** 👍 share with the raw votes in a tooltip-ish title. */
export function RatingValue({ rating, up, down }: { rating: number | null; up: number; down: number }) {
  if (rating === null) return <span className="text-text-muted">—</span>;
  return (
    <span className="tabular-nums" title={`👍 ${up} · 👎 ${down}`}>
      {formatPercent(rating, { fractionDigits: 0 })}
      <span className="text-xs text-text-muted"> ({up + down})</span>
    </span>
  );
}

/** Highlights {A} {B} {X} placeholders in question text. */
export function QuestionText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(\{[A-Z]\})/g);
  return (
    <span className={className}>
      {parts.map((part, i) =>
        /^\{[A-Z]\}$/.test(part) ? (
          <span key={i} className="rounded-sm bg-primary-soft px-0.5 font-mono text-primary-text">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </span>
  );
}
