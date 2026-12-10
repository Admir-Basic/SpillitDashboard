'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ImageUp, Loader2, Trash2 } from 'lucide-react';
import { useRef } from 'react';
import { toast } from 'sonner';

import {
  getAdminGetPackQueryKey,
  getAdminListPacksQueryKey,
  useAdminDeletePackIcon,
  useAdminUploadPackIcon,
} from '@/api/generated/endpoints/admin-content/admin-content';
import type { AdminPackDetail } from '@/api/generated/model';
import { Button } from '@/components/ui/button';
import { contentErrorMessage } from './lib';

const ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml';
const MAX_BYTES = 5 * 1024 * 1024;

type Props = {
  pack: AdminPackDetail;
  /** Current icon in the form (kept in sync so saving the form doesn't overwrite a fresh upload). */
  iconUrl: string;
  emoji: string;
  onChange: (iconUrl: string) => void;
};

/**
 * Pack icon image (PLAN §6.1): uploaded straight to the backend (stored as a 512px webp), shown in the app instead
 * of the emoji. Saves immediately — it doesn't wait for the form's Save button.
 */
export function PackIconUpload({ pack, iconUrl, emoji, onChange }: Props) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const upload = useAdminUploadPackIcon();
  const remove = useAdminDeletePackIcon();
  const busy = upload.isPending || remove.isPending;

  function applied(saved: AdminPackDetail, message: string) {
    queryClient.setQueryData(getAdminGetPackQueryKey(pack.id), saved);
    void queryClient.invalidateQueries({ queryKey: getAdminListPacksQueryKey() });
    onChange(saved.iconUrl ?? '');
    toast.success(message);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      toast.error('Image is too large', { description: 'Maximum 5 MB.' });
      return;
    }
    try {
      applied(await upload.mutateAsync({ packId: pack.id, data: { file } }), 'Icon uploaded.');
    } catch (error) {
      toast.error("Couldn't upload the icon", { description: contentErrorMessage(error) });
    } finally {
      if (input.current) input.current.value = '';
    }
  }

  async function onRemove() {
    try {
      applied(await remove.mutateAsync({ packId: pack.id }), 'Icon removed — the emoji is shown again.');
    } catch (error) {
      toast.error("Couldn't remove the icon", { description: contentErrorMessage(error) });
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-input border border-border bg-surface-alt text-3xl">
        {iconUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- object storage URL, any host
          <img src={iconUrl} alt="Current pack icon" className="size-full object-contain" />
        ) : (
          <span aria-hidden>{emoji || '🎁'}</span>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
            {upload.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <ImageUp aria-hidden />}
            {iconUrl ? 'Replace image' : 'Upload image'}
          </Button>
          {iconUrl ? (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onRemove}>
              {remove.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />}
              Remove
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-text-muted">PNG, JPEG, WebP or SVG up to 5 MB — square works best. Saved right away.</p>
      </div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
    </div>
  );
}
