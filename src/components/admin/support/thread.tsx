'use client';

import { CheckCheck, Lock } from 'lucide-react';
import { useEffect, useRef } from 'react';

import type { AdminSupportMessage } from '@/api/generated/model';
import { DateTime } from '@/components/admin/format';
import { EmptyState } from '@/components/admin/states';
import { cn } from '@/lib/utils';

/** Chat-like thread: user (left), admin replies (right, violet), internal notes (right, dashed sun), system (center). */
export function Thread({ messages, userName }: { messages: AdminSupportMessage[]; userName: string }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastId = messages.at(-1)?.id;

  // Jump to the newest message on open and whenever a new one arrives (polling / own reply).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [lastId]);

  if (messages.length === 0) {
    return <EmptyState title="No messages" description="This ticket has no messages yet." className="py-10" />;
  }

  return (
    <div ref={scrollRef} className="flex max-h-[62vh] min-h-64 flex-col gap-4 overflow-y-auto px-1 py-2" aria-label="Conversation">
      {messages.map((m) => (
        <Message key={m.id} message={m} userName={userName} />
      ))}
    </div>
  );
}

function Message({ message: m, userName }: { message: AdminSupportMessage; userName: string }) {
  if (m.authorType === 'SYSTEM') {
    return (
      <div className="flex justify-center">
        <p className="max-w-[80%] rounded-pill bg-surface-alt px-3 py-1 text-center text-xs text-text-muted">
          {m.text} · <DateTime value={m.createdAt} className="text-xs" />
        </p>
      </div>
    );
  }

  const fromUser = m.authorType === 'USER';
  const author = fromUser ? userName : (m.authorEmail ?? 'Support');

  return (
    <div className={cn('flex flex-col gap-1', fromUser ? 'items-start' : 'items-end')}>
      <div className={cn('flex items-center gap-2 px-1 text-xs text-text-muted', !fromUser && 'flex-row-reverse')}>
        {m.internal ? (
          <span className="inline-flex items-center gap-1 font-semibold text-sun-text">
            <Lock className="size-3" aria-hidden />
            Internal note
          </span>
        ) : null}
        <span className="font-medium text-text">{author}</span>
        <DateTime value={m.createdAt} className="text-xs" />
      </div>
      <div
        className={cn(
          'max-w-[85%] rounded-card px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-wrap md:max-w-[75%]',
          fromUser && 'rounded-tl-md bg-surface-alt text-text',
          !fromUser && !m.internal && 'rounded-tr-md bg-primary-deep text-on-dark',
          m.internal && 'rounded-tr-md border border-dashed border-sun bg-sun-soft text-text',
        )}
      >
        {m.text}
      </div>
      {!fromUser && !m.internal && m.readAt ? (
        <span className="inline-flex items-center gap-1 px-1 text-xs text-text-muted">
          <CheckCheck className="size-3.5 text-sky-text" aria-hidden />
          Seen by the user
        </span>
      ) : null}
    </div>
  );
}
