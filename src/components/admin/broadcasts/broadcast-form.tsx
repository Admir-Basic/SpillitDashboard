'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CalendarClock, ChevronLeft, FileText, Loader2, RefreshCw, Send, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import {
  getAdminGetBroadcastQueryKey,
  getAdminListBroadcastsQueryKey,
  useAdminCreateBroadcast,
  useAdminUpdateBroadcast,
  useAdminPreviewBroadcastAudience,
  useAdminSendBroadcastNow,
} from '@/api/generated/endpoints/admin-ops/admin-ops';
import type { AdminBroadcast, AdminCreateBroadcastRequest } from '@/api/generated/model';
import { PageHeader } from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { apiErrorMessage, InlineError, localInputToIso, Panel, toLocalInputValue, UtcHint } from '@/components/admin/purchases/shared';
import { AudienceFields, EMPTY_AUDIENCE, fromAudience, toAudience, type AudienceDraft } from './audience';
import { SendConfirmDialog } from './send-confirm';

const TITLE_MAX = 65;
const BODY_MAX = 240;

type Delivery = 'draft' | 'schedule' | 'now';

const DELIVERY: { value: Delivery; label: string; hint: string; icon: typeof Send }[] = [
  { value: 'draft', label: 'Save as draft', hint: 'Send it later from the list.', icon: FileText },
  { value: 'schedule', label: 'Schedule', hint: 'Sent automatically at the chosen time.', icon: CalendarClock },
  { value: 'now', label: 'Send now', hint: 'Goes out right after you confirm.', icon: Send },
];

const CODES: Record<string, string> = {
  INVALID_CHOICE: 'The scheduled time is in the past.',
  INVALID_STATE: 'This broadcast was already sent.',
};

/** New push broadcast (or edit of an unsent one) with a live notification preview and audience count. */
export function BroadcastForm({ initial }: { initial?: AdminBroadcast } = {}) {
  const editing = !!initial;
  const router = useRouter();
  const queryClient = useQueryClient();
  const ids = { title: useId(), body: useId(), schedule: useId() };
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [audienceDraft, setAudienceDraft] = useState<AudienceDraft>(initial ? fromAudience(initial.audience) : EMPTY_AUDIENCE);
  const [delivery, setDelivery] = useState<Delivery>(initial?.scheduledAt ? 'schedule' : 'draft');
  const [scheduledAt, setScheduledAt] = useState(initial?.scheduledAt ? toLocalInputValue(new Date(initial.scheduledAt)) : '');
  const [localError, setLocalError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const create = useAdminCreateBroadcast();
  const update = useAdminUpdateBroadcast();
  const sendNow = useAdminSendBroadcastNow();
  const preview = useAdminPreviewBroadcastAudience();
  const [previewKey, setPreviewKey] = useState<string | null>(null);

  const { audience, error: audienceError } = toAudience(audienceDraft);
  const audienceKey = JSON.stringify(audience);
  const previewFresh = preview.isSuccess && previewKey === audienceKey;
  const pending = create.isPending || update.isPending || sendNow.isPending;

  function previewAudience() {
    if (audienceError) return setLocalError(audienceError);
    setLocalError(null);
    setPreviewKey(audienceKey);
    preview.mutate({ data: { audience } });
  }

  function validate(): AdminCreateBroadcastRequest | null {
    const fail = (message: string) => {
      setLocalError(message);
      return null;
    };
    setLocalError(null);
    const data: AdminCreateBroadcastRequest = { title: title.trim(), body: body.trim(), audience };
    if (!data.title) return fail('Add a title.');
    if (!data.body) return fail('Add a message.');
    if (audienceError) return fail(audienceError);
    if (delivery === 'schedule') {
      const iso = localInputToIso(scheduledAt);
      if (!iso) return fail('Pick when to send it.');
      if (new Date(iso).getTime() <= Date.now()) return fail('The scheduled time must be in the future.');
      data.scheduledAt = iso;
    }
    return data;
  }

  /** Create, or save the edited broadcast (a draft clears its schedule). Returns the id. */
  async function save(data: AdminCreateBroadcastRequest): Promise<string> {
    if (!initial) return (await create.mutateAsync({ data })).id;
    const saved = await update.mutateAsync({ broadcastId: initial.id, data: { ...data, scheduledAt: data.scheduledAt ?? null } });
    queryClient.setQueryData(getAdminGetBroadcastQueryKey(initial.id), saved);
    return saved.id;
  }

  async function finish(message: string) {
    await queryClient.invalidateQueries({ queryKey: getAdminListBroadcastsQueryKey() });
    toast.success(message);
    router.push('/broadcasts');
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = validate();
    if (!data) return;
    if (delivery === 'now') {
      setConfirmOpen(true);
      return;
    }
    try {
      await save(data);
      await finish(delivery === 'schedule' ? 'Broadcast scheduled.' : editing ? 'Broadcast saved.' : 'Draft saved.');
    } catch {
      // Shown inline.
    }
  }

  async function createAndSend() {
    const data = validate();
    if (!data) throw new Error('Fix the form first.');
    let createdId: string;
    try {
      createdId = await save(data);
    } catch (error) {
      throw new Error(apiErrorMessage(error, CODES));
    }
    try {
      const sent = await sendNow.mutateAsync({ broadcastId: createdId });
      await finish(`Sent to ${formatNumber(sent.sentCount)} users.`);
    } catch (error) {
      await queryClient.invalidateQueries({ queryKey: getAdminListBroadcastsQueryKey() });
      toast.error(`Saved as a draft, but sending failed: ${apiErrorMessage(error, CODES)}`);
      router.push('/broadcasts');
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={
          <Link href="/broadcasts" className="inline-flex items-center gap-1 hover:text-text">
            <ChevronLeft className="size-4" aria-hidden />
            Broadcasts
          </Link>
        }
        title={editing ? 'Edit broadcast' : 'New broadcast'}
        description="The same text goes to everyone in the audience — filter by language and write it in that language."
      />

      <form onSubmit={onSubmit} className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Message">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor={ids.title}>Title</Label>
                <span className={cn('text-xs tabular-nums', title.length >= TITLE_MAX ? 'text-sun-text' : 'text-text-muted')}>
                  {title.length}/{TITLE_MAX}
                </span>
              </div>
              <Input id={ids.title} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX} placeholder="New pack just dropped 🔥" required />
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor={ids.body}>Message</Label>
                <span className={cn('text-xs tabular-nums', body.length >= BODY_MAX ? 'text-sun-text' : 'text-text-muted')}>
                  {body.length}/{BODY_MAX}
                </span>
              </div>
              <Textarea
                id={ids.body}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={BODY_MAX}
                rows={4}
                placeholder="Who in your group would survive a zombie apocalypse? Open Spillit and find out."
                required
              />
            </div>
          </Panel>

          <Panel
            title="Audience"
            description="Only users with push enabled on a device are counted. Banned and deleted accounts are skipped."
            actions={
              <Button type="button" variant="outline" onClick={previewAudience} disabled={preview.isPending}>
                {preview.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Users aria-hidden />}
                Preview audience
              </Button>
            }
          >
            <AudienceFields value={audienceDraft} onChange={setAudienceDraft} disabled={pending} />
            <div
              className={cn(
                'flex flex-wrap items-center gap-3 rounded-input px-4 py-3 text-sm',
                previewFresh ? 'bg-primary-soft text-primary-text' : 'bg-surface-alt text-text-muted',
              )}
              aria-live="polite"
            >
              <Users className="size-4" aria-hidden />
              {preview.isPending ? (
                'Counting…'
              ) : preview.isError ? (
                <span className="text-danger">{apiErrorMessage(preview.error)}</span>
              ) : preview.isSuccess ? (
                <>
                  <span>
                    <span className="font-display text-xl font-bold text-text">{formatNumber(preview.data.count)}</span> users match
                    {previewFresh ? '' : ' (before your last change)'}
                  </span>
                  {!previewFresh ? (
                    <Button type="button" size="xs" variant="ghost" onClick={previewAudience}>
                      <RefreshCw aria-hidden />
                      Recount
                    </Button>
                  ) : null}
                </>
              ) : (
                'Click “Preview audience” to count who would get it.'
              )}
            </div>
          </Panel>

          <Panel title="Delivery">
            <div role="radiogroup" aria-label="Delivery" className="grid grid-cols-1 gap-2 md:grid-cols-3">
              {DELIVERY.map(({ value, label, hint, icon: Icon }) => {
                const active = delivery === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setDelivery(value)}
                    className={cn(
                      'flex flex-col items-start gap-1 rounded-input border p-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                      active ? 'border-primary bg-primary-soft' : 'border-border bg-surface hover:bg-surface-alt',
                    )}
                  >
                    <span className={cn('flex items-center gap-2 text-sm font-semibold', active ? 'text-primary-text' : 'text-text')}>
                      <Icon className="size-4" aria-hidden />
                      {label}
                    </span>
                    <span className="text-xs text-text-muted">{hint}</span>
                  </button>
                );
              })}
            </div>
            {delivery === 'schedule' ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor={ids.schedule}>Send at</Label>
                <Input id={ids.schedule} type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className="max-w-64" required />
                <UtcHint value={scheduledAt} />
                <p className="text-xs text-text-muted">The worker checks every minute. The audience is counted at send time.</p>
              </div>
            ) : null}
          </Panel>

          <InlineError message={localError ?? ((create.error ?? update.error) && delivery !== 'now' ? apiErrorMessage(create.error ?? update.error, CODES) : null)} />

          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" nativeButton={false} render={<Link href="/broadcasts" />}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {delivery === 'draft' ? 'Save draft' : delivery === 'schedule' ? 'Schedule broadcast' : 'Review & send'}
            </Button>
          </div>
        </div>

        <aside className="flex flex-col gap-3 xl:sticky xl:top-20">
          <h2 className="text-xs font-semibold tracking-wide text-text-muted uppercase">Preview</h2>
          <PushPreview title={title} body={body} />
          <p className="text-xs text-text-muted">Approximation — iOS and Android truncate long text differently (about 4 lines on the lock screen).</p>
        </aside>
      </form>

      <SendConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={title.trim()}
        body={body.trim()}
        audience={audience}
        onConfirm={createAndSend}
      />
    </div>
  );
}

/** Lock-screen style notification mock. */
function PushPreview({ title, body }: { title: string; body: string }) {
  return (
    <div className="relative overflow-hidden rounded-card bg-linear-to-b from-primary-deep to-bg p-4 pb-10">
      <div aria-hidden className="pointer-events-none absolute -top-12 -right-10 size-40 rounded-full bg-pink/30 blur-3xl" />
      <p className="relative mb-6 text-center font-display text-4xl font-bold text-on-dark tabular-nums">9:41</p>
      <div className="relative flex gap-3 rounded-input bg-surface/90 p-3 shadow-lg backdrop-blur">
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-linear-to-br from-primary to-primary-deep font-display text-lg font-extrabold text-accent"
        >
          S
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 text-xs text-text-muted">
            <span className="font-semibold tracking-wide uppercase">Spillit</span>
            <span>now</span>
          </div>
          <p className={cn('truncate text-sm font-semibold', !title && 'text-text-muted')}>{title || 'Title'}</p>
          <p className={cn('line-clamp-4 text-sm break-words whitespace-pre-line', body ? 'text-text' : 'text-text-muted')}>{body || 'Your message shows up here.'}</p>
        </div>
      </div>
    </div>
  );
}
