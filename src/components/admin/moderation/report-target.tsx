'use client';

import type { AdminReportItem, AdminReportTargetGroup } from '@/api/generated/model';
import { DateTime } from '@/components/admin/format';
import { StatusBadge, StatusValueBadge } from '@/components/admin/status-badge';
import { EntityLink, IdText, questionSourceLabel, UserLink } from '@/components/admin/users/common';

function InGroup({ group }: { group: AdminReportTargetGroup }) {
  if (!group) return null;
  return (
    <span>
      in <EntityLink href={`/groups/${group.id}`}>{group.name}</EntityLink>
      {group.deleted ? ' (deleted)' : ''}
    </span>
  );
}

/** What was reported: a short, safe preview of the target (text, GIFs as a link, photo challenge photos as a thumbnail). */
export function ReportTargetPreview({ report }: { report: AdminReportItem }) {
  const t = report.target;
  if (!t.exists) {
    return (
      <span className="flex flex-col gap-0.5">
        <span className="text-text-muted italic">Target no longer exists</span>
        <IdText id={report.targetId} />
      </span>
    );
  }

  switch (report.targetType) {
    case 'USER':
      return t.user ? (
        <span className="flex flex-wrap items-center gap-2">
          <UserLink user={t.user} />
          {t.user.status !== 'active' ? <StatusValueBadge status={t.user.status} /> : null}
        </span>
      ) : null;

    case 'GROUP':
      return t.group ? (
        <span className="flex flex-wrap items-center gap-2">
          <EntityLink href={`/groups/${t.group.id}`}>{t.group.name}</EntityLink>
          {t.group.deleted ? <StatusBadge>Deleted</StatusBadge> : null}
        </span>
      ) : null;

    case 'MESSAGE': {
      const m = t.message;
      if (!m) return null;
      return (
        <span className="flex max-w-md flex-col gap-1">
          {m.deleted ? (
            <span className="text-text-muted italic">Message deleted</span>
          ) : m.text ? (
            <span className="line-clamp-3 rounded-input bg-surface-alt px-2.5 py-1.5 text-sm">“{m.text}”</span>
          ) : null}
          {!m.deleted && m.gifUrl ? (
            <a
              href={m.gifUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="w-fit text-xs text-highlight hover:underline"
            >
              View GIF ↗
            </a>
          ) : null}
          <span className="flex flex-wrap gap-1 text-xs text-text-muted">
            <span>
              by <UserLink user={m.author} />
            </span>
            <InGroup group={t.group} />
          </span>
        </span>
      );
    }

    case 'QUESTION': {
      const q = t.question;
      if (!q) return null;
      return (
        <span className="flex max-w-md flex-col gap-1">
          <span className="line-clamp-3 text-sm font-medium">{q.text}</span>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
            <StatusBadge tone={q.source === 'CUSTOM' ? 'pink' : q.source === 'QUICK' ? 'info' : q.source === 'AI' ? 'warning' : 'neutral'}>
              {questionSourceLabel(q.source, q.packSlug)}
            </StatusBadge>
            {q.templateActive === false ? <StatusBadge tone="danger">Deactivated</StatusBadge> : null}
            {q.author ? (
              <span>
                by <UserLink user={q.author} />
              </span>
            ) : null}
            <InGroup group={t.group} />
          </span>
        </span>
      );
    }

    case 'PHOTO': {
      const p = t.photo;
      if (!p) return null;
      const showImage = !p.removed && !!p.imageUrl;
      return (
        <span className="flex max-w-md items-start gap-3">
          {showImage ? (
            <a
              href={p.imageUrl!}
              target="_blank"
              rel="noreferrer noopener"
              title="Open full size"
              className="shrink-0 overflow-hidden rounded-input border border-border bg-surface-alt"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- object storage URL, any host */}
              <img
                src={p.imageUrl!}
                alt="Reported photo"
                width={p.width || undefined}
                height={p.height || undefined}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-28 w-28 object-cover"
              />
            </a>
          ) : (
            <span className="flex h-28 w-28 shrink-0 items-center justify-center rounded-input border border-dashed border-border bg-surface-alt px-2 text-center text-xs text-text-muted italic">
              {p.removed ? 'Photo removed' : 'Image no longer stored'}
            </span>
          )}
          <span className="flex min-w-0 flex-col gap-1">
            <span className="line-clamp-2 text-sm font-medium">“{p.prompt}”</span>
            <span className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
              <StatusBadge tone={p.challengeStatus === 'OPEN' ? 'success' : 'neutral'} dot={p.challengeStatus === 'OPEN'}>
                {p.challengeStatus === 'OPEN' ? 'Challenge open' : 'Challenge closed'}
              </StatusBadge>
              {p.removed ? <StatusBadge tone="danger">Removed</StatusBadge> : null}
              <span className="tabular-nums">
                {p.votes} vote{p.votes === 1 ? '' : 's'}
              </span>
            </span>
            <span className="flex flex-wrap gap-1 text-xs text-text-muted">
              <span>
                by <UserLink user={p.uploader} />
                {p.uploaderNickname && p.uploaderNickname !== p.uploader.displayName ? ` (“${p.uploaderNickname}”)` : ''}
              </span>
              <InGroup group={t.group} />
            </span>
            <span className="text-xs text-text-muted">
              Challenge of {p.forDate} · sent <DateTime value={p.createdAt} />
              {p.width > 0 && p.height > 0 ? ` · ${p.width}×${p.height}` : ''}
            </span>
          </span>
        </span>
      );
    }

    case 'ANSWER': {
      const a = t.answer;
      if (!a) return null;
      return (
        <span className="flex max-w-md flex-col gap-1">
          <span className="line-clamp-2 text-xs text-text-muted">
            Q: <span className="font-medium text-text">{a.questionText}</span>
          </span>
          {a.removed ? (
            <span className="text-text-muted italic">Answer removed</span>
          ) : a.text ? (
            <span className="line-clamp-3 rounded-input bg-surface-alt px-2.5 py-1.5 text-sm">“{a.text}”</span>
          ) : (
            <span className="text-text-muted italic">No text</span>
          )}
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
            {a.removed ? <StatusBadge tone="danger">Removed</StatusBadge> : null}
            {a.isAnonymous ? (
              <span title="On anonymous questions members never see who wrote an answer.">
                <StatusBadge tone="info">Anonymous — members don’t see the author</StatusBadge>
              </span>
            ) : null}
            <span>
              by <UserLink user={a.author} />
              {a.authorNickname && a.authorNickname !== a.author.displayName ? ` (“${a.authorNickname}”)` : ''}
            </span>
            <InGroup group={t.group} />
          </span>
          <span className="text-xs text-text-muted">
            Written <DateTime value={a.createdAt} />
          </span>
        </span>
      );
    }

    default:
      return <span className="text-text-muted">{t.label ?? report.targetId}</span>;
  }
}

/** Who BAN_USER would ban, or why it can't (mirrors the backend rules). */
export function banTarget(report: AdminReportItem): { ok: true; label: string } | { ok: false; reason: string } {
  const t = report.target;
  switch (report.targetType) {
    case 'USER':
      return { ok: true, label: t.user?.displayName || 'the reported user' };
    case 'MESSAGE':
      return t.message?.author
        ? { ok: true, label: `${t.message.author.displayName || 'the author'} (message author)` }
        : { ok: false, reason: 'The message has no author anymore.' };
    case 'QUESTION':
      return t.question?.author
        ? { ok: true, label: `${t.question.author.displayName || 'the author'} (wrote the question)` }
        : { ok: false, reason: 'Only member-written questions have an author to ban.' };
    case 'PHOTO':
      return t.photo?.uploader
        ? { ok: true, label: `${t.photo.uploader.displayName || t.photo.uploaderNickname || 'the uploader'} (sent the photo)` }
        : { ok: false, reason: 'The photo has no uploader anymore.' };
    case 'ANSWER':
      return t.answer?.author
        ? { ok: true, label: `${t.answer.author.displayName || t.answer.authorNickname || 'the author'} (wrote the answer)` }
        : { ok: false, reason: 'The answer has no author anymore.' };
    case 'GROUP':
      return { ok: false, reason: 'A group has no single user to ban — delete the group or ban a member.' };
    default:
      return { ok: false, reason: 'This target has no single user to ban.' };
  }
}

/** What DELETE_CONTENT does per target type. */
export function deleteEffect(report: AdminReportItem): string {
  switch (report.targetType) {
    case 'MESSAGE':
      return 'Deletes the chat message for everyone.';
    case 'QUESTION':
      return report.target.question?.templateId
        ? 'Deactivates the pack question so no group gets it again.'
        : 'Member-written question: there is no pack question to deactivate (use Ban user to act on the author).';
    case 'USER':
      return 'Deletes the reported account (anonymised, removed from all groups).';
    case 'GROUP':
      return 'Deletes the group for all its members.';
    case 'PHOTO':
      return report.target.photo?.removed
        ? 'The photo is already removed — nothing more to delete.'
        : 'Removes the photo from the photo challenge for everyone (the image is deleted; votes for it no longer count).';
    case 'ANSWER':
      return report.target.answer?.removed
        ? 'The answer is already removed — nothing more to delete.'
        : 'Blanks the answer text for everyone (it shows as “removed”); the answer itself, its likes, coins and streak stay.';
    default:
      return 'Deletes the reported content.';
  }
}

/** Label of the DELETE_CONTENT action per target type. */
export function deleteLabel(report: AdminReportItem): string {
  switch (report.targetType) {
    case 'PHOTO':
      return 'Remove photo';
    case 'ANSWER':
      return 'Remove answer';
    case 'MESSAGE':
      return 'Delete message';
    case 'QUESTION':
      return 'Deactivate question';
    case 'USER':
      return 'Delete account';
    case 'GROUP':
      return 'Delete group';
    default:
      return 'Delete content';
  }
}
