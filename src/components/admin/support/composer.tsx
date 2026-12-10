'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Loader2, Lock, MessageSquareQuote, Send, Settings2 } from 'lucide-react';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { toast } from 'sonner';

import {
  getAdminGetTicketQueryKey,
  getAdminListTicketsQueryKey,
  useAdminListSavedReplies,
  useAdminReplyToTicket,
} from '@/api/generated/endpoints/admin-support/admin-support';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { apiErrorMessage, InlineError } from '@/components/admin/purchases/shared';
import { SavedRepliesDialog } from './saved-replies-dialog';

const TEXT_MAX = 4000;

type Mode = 'reply' | 'note';

/** Reply / internal-note composer with saved replies. Ctrl/⌘+Enter sends. */
export function Composer({ ticketId, hasAppUser, contactEmail }: { ticketId: string; hasAppUser: boolean; contactEmail: string | null }) {
  const queryClient = useQueryClient();
  const textId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<Mode>('reply');
  const [text, setText] = useState('');
  const [managerOpen, setManagerOpen] = useState(false);
  const savedReplies = useAdminListSavedReplies();
  const reply = useAdminReplyToTicket();

  const isNote = mode === 'note';
  const trimmed = text.trim();
  const canSend = trimmed.length > 0 && !reply.isPending;

  function insert(body: string) {
    const el = textareaRef.current;
    if (!el) {
      setText((t) => (t ? `${t}\n${body}` : body));
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = `${text.slice(0, start)}${body}${text.slice(end)}`.slice(0, TEXT_MAX);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      const caret = Math.min(start + body.length, next.length);
      el.setSelectionRange(caret, caret);
    });
  }

  async function send() {
    if (!canSend) return;
    try {
      await reply.mutateAsync({ ticketId, data: { text: trimmed, internal: isNote } });
      setText('');
      toast.success(isNote ? 'Internal note added.' : hasAppUser ? 'Reply sent — the user gets a push.' : 'Reply saved.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getAdminGetTicketQueryKey(ticketId) }),
        queryClient.invalidateQueries({ queryKey: getAdminListTicketsQueryKey() }),
      ]);
    } catch {
      // Shown inline.
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void send();
    }
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-card border p-4 transition-colors',
        isNote ? 'border-dashed border-sun bg-sun-soft/60' : 'border-border bg-surface',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="radiogroup" aria-label="Message type" className="inline-flex rounded-pill bg-surface-alt p-1">
          {(
            [
              { value: 'reply', label: 'Reply', icon: Send },
              { value: 'note', label: 'Internal note', icon: Lock },
            ] as const
          ).map(({ value, label, icon: Icon }) => {
            const active = mode === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setMode(value)}
                className={cn(
                  'inline-flex h-7 items-center gap-1.5 rounded-pill px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  active && value === 'reply' && 'bg-primary text-on-dark',
                  active && value === 'note' && 'bg-sun text-on-light',
                  !active && 'text-text-muted hover:text-text',
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {label}
              </button>
            );
          })}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
            <MessageSquareQuote aria-hidden />
            Saved replies
            <ChevronDown aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-80 w-80 overflow-y-auto">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Insert at cursor</DropdownMenuLabel>
              {savedReplies.isPending ? (
                <DropdownMenuItem disabled>Loading…</DropdownMenuItem>
              ) : savedReplies.isError ? (
                <DropdownMenuItem disabled>{apiErrorMessage(savedReplies.error)}</DropdownMenuItem>
              ) : savedReplies.data.items.length === 0 ? (
                <DropdownMenuItem disabled>No saved replies yet</DropdownMenuItem>
              ) : (
                savedReplies.data.items.map((r) => (
                  <DropdownMenuItem key={r.id} onClick={() => insert(r.body)} className="flex-col items-start gap-0.5">
                    <span className="font-medium">{r.title}</span>
                    <span className="line-clamp-1 text-xs text-text-muted">{r.body}</span>
                  </DropdownMenuItem>
                ))
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setManagerOpen(true)}>
              <Settings2 aria-hidden />
              Manage saved replies…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <SavedRepliesDialog open={managerOpen} onOpenChange={setManagerOpen} trigger={null} />
      </div>

      <Label htmlFor={textId} className="sr-only">
        {isNote ? 'Internal note' : 'Reply'}
      </Label>
      <Textarea
        id={textId}
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        maxLength={TEXT_MAX}
        rows={5}
        placeholder={isNote ? 'Only admins see this note…' : 'Write a reply to the user…'}
        className="min-h-28 bg-surface"
      />

      {!isNote && !hasAppUser ? (
        <p className="text-xs text-sun-text">
          This ticket has no app account, so the user won&apos;t get a push.
          {contactEmail ? ` Reply by email to ${contactEmail} as well.` : ''}
        </p>
      ) : null}

      <InlineError message={reply.error ? apiErrorMessage(reply.error) : null} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-text-muted">
          {isNote ? 'Notes are never shown to the user and don’t change the status.' : 'Sending a reply sets the status to “Waiting on user”.'}{' '}
          <span className="hidden md:inline">Ctrl/⌘ + Enter to send.</span>
        </p>
        <div className="flex items-center gap-3">
          <span className="text-xs text-text-muted tabular-nums">
            {text.length}/{TEXT_MAX}
          </span>
          <Button
            onClick={() => void send()}
            disabled={!canSend}
            className={cn(isNote && 'bg-sun text-on-light hover:bg-sun/85')}
          >
            {reply.isPending ? <Loader2 className="animate-spin" aria-hidden /> : isNote ? <Lock aria-hidden /> : <Send aria-hidden />}
            {isNote ? 'Add note' : 'Send reply'}
          </Button>
        </div>
      </div>
    </div>
  );
}
