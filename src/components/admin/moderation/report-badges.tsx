import { Flag, Image as ImageIcon, MessageSquare, MessageSquareText, PenLine, User, UsersRound } from 'lucide-react';

import { StatusBadge, type BadgeTone } from '@/components/admin/status-badge';
import { humanize } from '@/components/admin/users/common';

const TARGET: Record<string, { label: string; tone: BadgeTone; icon: typeof Flag }> = {
  USER: { label: 'User', tone: 'primary', icon: User },
  MESSAGE: { label: 'Message', tone: 'info', icon: MessageSquare },
  QUESTION: { label: 'Question', tone: 'warning', icon: MessageSquareText },
  GROUP: { label: 'Group', tone: 'pink', icon: UsersRound },
  PHOTO: { label: 'Photo', tone: 'success', icon: ImageIcon },
  ANSWER: { label: 'Answer', tone: 'danger', icon: PenLine },
};

export function TargetTypeBadge({ type }: { type: string }) {
  const t = TARGET[type] ?? { label: humanize(type), tone: 'neutral' as const, icon: Flag };
  const Icon = t.icon;
  return (
    <StatusBadge tone={t.tone}>
      <Icon className="size-3" aria-hidden />
      {t.label}
    </StatusBadge>
  );
}

/** Reports store `REASON` or `REASON: free text` (the app's report form). */
export function splitReason(reason: string): { code: string; details: string | null } {
  const match = /^([A-Z_]+)(?::\s*([\s\S]*))?$/.exec(reason.trim());
  if (!match) return { code: reason, details: null };
  return { code: humanize(match[1]), details: match[2]?.trim() || null };
}

export function ReportReason({ reason }: { reason: string }) {
  const { code, details } = splitReason(reason);
  return (
    <span className="flex flex-col gap-0.5">
      <span className="font-medium">{code}</span>
      {details ? <span className="line-clamp-2 text-xs text-text-muted">“{details}”</span> : null}
    </span>
  );
}
