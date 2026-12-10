'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { getAdminListPacksQueryKey, useAdminListPacks, useAdminReorderPacks } from '@/api/generated/endpoints/admin-content/admin-content';
import type { AdminPackListItem } from '@/api/generated/model';
import { ErrorState } from '@/components/admin/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { PackFlags } from './pack-badges';
import { toastError } from './lib';
import { SortableList } from './sortable-list';

const ALL_PACKS = { page: 1, pageSize: 200, sort: 'order' } as const;

/** Global pack order (Pack.order → order inside each section in the app). */
export function PackReorderDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const query = useAdminListPacks(ALL_PACKS, { query: { enabled: open } });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col rounded-card sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-bold">Reorder packs</DialogTitle>
          <DialogDescription>
            Drag packs (or use the arrows). In the app, packs are shown inside their section in this order.
          </DialogDescription>
        </DialogHeader>
        {query.isPending ? (
          <div className="flex flex-col gap-1.5">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-11 rounded-input" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState error={query.error} />
        ) : (
          <ReorderForm key={query.dataUpdatedAt} initial={query.data.items} onDone={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReorderForm({ initial, onDone }: { initial: AdminPackListItem[]; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [items, setItems] = useState(initial);
  const dirty = items.some((p, i) => p.id !== initial[i]?.id);
  const reorder = useAdminReorderPacks({
    mutation: {
      onSuccess: async () => {
        toast.success('Pack order saved.');
        await queryClient.invalidateQueries({ queryKey: getAdminListPacksQueryKey() });
        onDone();
      },
      onError: (error) => toastError("Couldn't save the order", error),
    },
  });

  return (
    <>
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        <SortableList
          items={items}
          getId={(p) => p.id}
          onReorder={setItems}
          disabled={reorder.isPending}
          renderItem={(p) => (
            <div className="flex items-center gap-2">
              <span className="text-lg" aria-hidden>
                {p.emoji ?? '📦'}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">{p.name.en}</span>
              <span className="hidden truncate text-xs text-text-muted sm:inline">{p.section?.name.en ?? 'No section'}</span>
              <PackFlags pack={p} showActive={false} />
            </div>
          )}
        />
      </div>
      <DialogFooter className="rounded-b-card">
        <Button variant="ghost" onClick={onDone} disabled={reorder.isPending}>
          Cancel
        </Button>
        <Button onClick={() => reorder.mutate({ data: { ids: items.map((p) => p.id) } })} disabled={!dirty || reorder.isPending}>
          {reorder.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Save order
        </Button>
      </DialogFooter>
    </>
  );
}
