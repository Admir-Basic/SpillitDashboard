'use client';

import { Loader2, Users } from 'lucide-react';
import { useEffect } from 'react';

import { useAdminPreviewBroadcastAudience } from '@/api/generated/endpoints/admin-ops/admin-ops';
import type { AdminBroadcastAudience } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { formatNumber } from '@/lib/format';
import { apiErrorMessage } from '@/components/admin/purchases/shared';
import { AudienceSummary } from './audience';

/**
 * "Send now" confirmation: counts the audience (`POST /admin/broadcasts/preview-audience`) when it opens
 * and states it in the dialog. Sending can't be undone.
 */
export function SendConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  audience,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  audience: AdminBroadcastAudience;
  onConfirm: () => Promise<unknown>;
}) {
  const preview = useAdminPreviewBroadcastAudience();
  const { mutate, reset } = preview;
  const audienceKey = JSON.stringify(audience);

  useEffect(() => {
    if (open) mutate({ data: { audience: JSON.parse(audienceKey) as AdminBroadcastAudience } });
    else reset();
  }, [open, audienceKey, mutate, reset]);

  const count = preview.data?.count;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      destructive={false}
      title="Send this push now?"
      description="It goes out immediately and can't be recalled."
      confirmLabel={count !== undefined ? `Send to ${formatNumber(count)} users` : 'Send now'}
      onConfirm={onConfirm}
    >
      <div className="flex flex-col gap-3">
        <div className="rounded-input bg-surface-alt p-3 text-sm">
          <p className="font-semibold">{title}</p>
          <p className="line-clamp-3 text-text-muted">{body}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Users className="size-4 text-text-muted" aria-hidden />
          {preview.isPending ? (
            <span className="inline-flex items-center gap-1.5 text-text-muted">
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              Counting the audience…
            </span>
          ) : preview.isError ? (
            <span className="text-danger">Couldn&apos;t count the audience: {apiErrorMessage(preview.error)}</span>
          ) : count !== undefined ? (
            <span>
              <span className="font-display text-lg font-bold">{formatNumber(count)}</span> users match
            </span>
          ) : null}
          <AudienceSummary audience={audience} />
        </div>
        {count === 0 ? <p className="text-sm text-sun-text">Nobody matches this audience right now — the push would reach no one.</p> : null}
      </div>
    </ConfirmDialog>
  );
}
