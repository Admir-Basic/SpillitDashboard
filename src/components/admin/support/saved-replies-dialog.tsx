'use client';

import { useQueryClient } from '@tanstack/react-query';
import { BookmarkPlus, Loader2, MessageSquareQuote, Pencil, Plus, Trash2 } from 'lucide-react';
import { useId, useState, type FormEvent, type ReactElement } from 'react';
import { toast } from 'sonner';

import {
  getAdminListSavedRepliesQueryKey,
  useAdminCreateSavedReply,
  useAdminDeleteSavedReply,
  useAdminListSavedReplies,
  useAdminUpdateSavedReply,
} from '@/api/generated/endpoints/admin-support/admin-support';
import type { AdminSavedReply } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { EmptyState, ErrorState } from '@/components/admin/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { apiErrorMessage, InlineError } from '@/components/admin/purchases/shared';

const TITLE_MAX = 80;
const BODY_MAX = 4000;

type Editing = { mode: 'create' } | { mode: 'edit'; reply: AdminSavedReply } | null;

/** Saved replies (macros) manager: list, create, edit, delete. */
export function SavedRepliesDialog({
  open,
  onOpenChange,
  trigger,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactElement | null;
}) {
  const [openState, setOpenState] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  const isOpen = open ?? openState;

  function setOpen(next: boolean) {
    if (!next) setEditing(null);
    setOpenState(next);
    onOpenChange?.(next);
  }

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger === null ? null : (
        <DialogTrigger
          render={
            trigger ?? (
              <Button variant="outline">
                <MessageSquareQuote aria-hidden />
                Saved replies
              </Button>
            )
          }
        />
      )}
      <DialogContent className="rounded-card p-6 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-bold">Saved replies</DialogTitle>
          <DialogDescription>Reusable answers for the reply composer. Shared by every support admin.</DialogDescription>
        </DialogHeader>
        {editing ? <ReplyForm editing={editing} onDone={() => setEditing(null)} /> : <ReplyList onCreate={() => setEditing({ mode: 'create' })} onEdit={(reply) => setEditing({ mode: 'edit', reply })} />}
      </DialogContent>
    </Dialog>
  );
}

function ReplyList({ onCreate, onEdit }: { onCreate: () => void; onEdit: (reply: AdminSavedReply) => void }) {
  const queryClient = useQueryClient();
  const query = useAdminListSavedReplies();
  const remove = useAdminDeleteSavedReply();

  async function onDelete(reply: AdminSavedReply) {
    await remove.mutateAsync({ replyId: reply.id });
    await queryClient.invalidateQueries({ queryKey: getAdminListSavedRepliesQueryKey() });
    toast.success(`Deleted “${reply.title}”.`);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button onClick={onCreate}>
          <Plus aria-hidden />
          New saved reply
        </Button>
      </div>
      <div className="max-h-[55vh] overflow-y-auto">
        {query.isPending ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-16 rounded-input" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState error={query.error} action={<Button variant="outline" onClick={() => query.refetch()}>Try again</Button>} className="py-6" />
        ) : query.data.items.length === 0 ? (
          <EmptyState icon={BookmarkPlus} title="No saved replies yet" description="Create answers you send often — greetings, refund steps, known bugs." className="py-6" />
        ) : (
          <ul className="flex flex-col gap-2">
            {query.data.items.map((reply) => (
              <li key={reply.id} className="flex items-start gap-3 rounded-input border border-border bg-surface-alt/50 p-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-medium">{reply.title}</span>
                  <span className="line-clamp-2 text-xs whitespace-pre-line text-text-muted">{reply.body}</span>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${reply.title}`} onClick={() => onEdit(reply)}>
                  <Pencil />
                </Button>
                <ConfirmDialog
                  trigger={
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${reply.title}`} className="text-danger hover:text-danger">
                      <Trash2 />
                    </Button>
                  }
                  title="Delete saved reply?"
                  description={`“${reply.title}” will be removed for every admin.`}
                  confirmLabel="Delete"
                  onConfirm={() => onDelete(reply)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ReplyForm({ editing, onDone }: { editing: NonNullable<Editing>; onDone: () => void }) {
  const queryClient = useQueryClient();
  const titleId = useId();
  const bodyId = useId();
  const initial = editing.mode === 'edit' ? editing.reply : null;
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const create = useAdminCreateSavedReply();
  const update = useAdminUpdateSavedReply();
  const pending = create.isPending || update.isPending;
  const error = create.error ?? update.error;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = { title: title.trim(), body: body.trim() };
    if (!data.title || !data.body) return;
    try {
      if (initial) await update.mutateAsync({ replyId: initial.id, data });
      else await create.mutateAsync({ data });
      await queryClient.invalidateQueries({ queryKey: getAdminListSavedRepliesQueryKey() });
      toast.success(initial ? 'Saved reply updated.' : 'Saved reply created.');
      onDone();
    } catch {
      // Shown inline below.
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={titleId}>Title</Label>
        <Input id={titleId} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX} placeholder="e.g. Refund — how to request" required autoFocus />
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor={bodyId}>Text</Label>
          <span className="text-xs text-text-muted tabular-nums">
            {body.length}/{BODY_MAX}
          </span>
        </div>
        <Textarea id={bodyId} value={body} onChange={(e) => setBody(e.target.value)} maxLength={BODY_MAX} rows={8} placeholder="Hi! Thanks for reaching out…" required />
      </div>
      <InlineError message={error ? apiErrorMessage(error) : null} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || !title.trim() || !body.trim()}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {initial ? 'Save changes' : 'Create'}
        </Button>
      </div>
    </form>
  );
}
