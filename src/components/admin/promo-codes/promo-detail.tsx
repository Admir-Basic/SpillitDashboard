'use client';

import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Loader2, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import { isApiError } from '@/api/client';
import {
  getAdminGetPromoCodeQueryKey,
  getAdminListPromoCodesQueryKey,
  useAdminDeletePromoCode,
  useAdminGetPromoCode,
  useAdminListPromoRedemptions,
  useAdminUpdatePromoCode,
} from '@/api/generated/endpoints/admin-promo-codes/admin-promo-codes';
import type { AdminPromoCode, AdminPromoRedemptionPageItemsItem, AdminUpdatePromoCodeRequest } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { createDataTableColumnHelper, DataTable, useDataTableState } from '@/components/admin/data-table';
import { DateTime, Num } from '@/components/admin/format';
import { PageHeader } from '@/components/admin/page-header';
import { ErrorState } from '@/components/admin/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { apiErrorMessage, InlineError, localInputToIso, Panel, toLocalInputValue, UtcHint } from '@/components/admin/purchases/shared';
import { CopyCode, PromoRewards, PromoStatusBadge, UsageBar } from './promo-bits';

const CODES: Record<string, string> = {
  INVALID_STATE: "Max uses can't be lower than the number of redemptions.",
};

const redemptionCol = createDataTableColumnHelper<AdminPromoRedemptionPageItemsItem>();
const redemptionColumns = redemptionCol.columns([
  redemptionCol.accessor((r) => r.user.displayName, {
    id: 'user',
    header: 'User',
    cell: (c) => (
      <span className="flex flex-col">
        <span className="font-medium">{c.getValue() ?? 'Unnamed user'}</span>
        <span className="font-mono text-xs text-text-muted">{c.row.original.user.id.slice(0, 8)}</span>
      </span>
    ),
  }),
  redemptionCol.accessor('createdAt', { header: 'Redeemed', cell: (c) => <DateTime value={c.getValue()} /> }),
]);

export function PromoDetail() {
  const { id } = useParams<{ id: string }>();
  const query = useAdminGetPromoCode(id);

  const backLink = (
    <Link href="/promo-codes" className="inline-flex items-center gap-1 hover:text-text">
      <ChevronLeft className="size-4" aria-hidden />
      Promo codes
    </Link>
  );

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-6" aria-busy>
        <div className="text-sm text-text-muted">{backLink}</div>
        <Skeleton className="h-9 w-64 rounded-input" />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Skeleton className="h-72 rounded-card" />
          <Skeleton className="h-72 rounded-card" />
        </div>
      </div>
    );
  }

  if (query.isError) {
    const notFound = isApiError(query.error) && query.error.status === 404;
    return (
      <div className="flex flex-col gap-6">
        <div className="text-sm text-text-muted">{backLink}</div>
        <ErrorState
          title={notFound ? 'Promo code not found' : "Couldn't load the promo code"}
          error={query.error}
          action={<Button variant="outline" onClick={() => query.refetch()}>Try again</Button>}
        />
      </div>
    );
  }

  const promo = query.data;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={backLink}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{promo.code}</span>
            <PromoStatusBadge promo={promo} />
          </span>
        }
        description={
          <span>
            Created <DateTime value={promo.createdAt} />
          </span>
        }
        actions={<DeletePromo promo={promo} />}
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Panel title="Overview">
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-3 text-sm">
              <dt className="text-text-muted">Code</dt>
              <dd>
                <CopyCode code={promo.code} />
              </dd>
              <dt className="text-text-muted">Gives</dt>
              <dd>
                <PromoRewards promo={promo} />
              </dd>
              <dt className="text-text-muted">Redemptions</dt>
              <dd>
                <UsageBar used={promo.usedCount} max={promo.maxUses} className="max-w-60" />
              </dd>
              <dt className="text-text-muted">Expires</dt>
              <dd>{promo.expiresAt ? <DateTime value={promo.expiresAt} /> : <span className="text-text-muted">Never</span>}</dd>
            </dl>
            <p className="text-xs text-text-muted">The reward can&apos;t be changed after creation — deactivate this code and create a new one instead.</p>
          </Panel>
          <EditPromo key={`${promo.maxUses}|${promo.expiresAt ?? ''}`} promo={promo} />
        </div>
        <Redemptions promoId={promo.id} total={promo.usedCount} />
      </div>
    </div>
  );
}

function useInvalidatePromo(promoId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getAdminGetPromoCodeQueryKey(promoId) }),
      queryClient.invalidateQueries({ queryKey: getAdminListPromoCodesQueryKey() }),
    ]);
}

function EditPromo({ promo }: { promo: AdminPromoCode }) {
  const ids = { maxUses: useId(), expires: useId(), never: useId(), active: useId() };
  const invalidate = useInvalidatePromo(promo.id);
  const update = useAdminUpdatePromoCode();
  const [maxUses, setMaxUses] = useState(String(promo.maxUses));
  const [never, setNever] = useState(!promo.expiresAt);
  const [expiresAt, setExpiresAt] = useState(promo.expiresAt ? toLocalInputValue(new Date(promo.expiresAt)) : '');
  const [localError, setLocalError] = useState<string | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  async function save(data: AdminUpdatePromoCodeRequest, message: string) {
    await update.mutateAsync({ promoId: promo.id, data });
    await invalidate();
    toast.success(message);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLocalError(null);
    const uses = Number(maxUses);
    if (!Number.isInteger(uses) || uses < 1 || uses > 10_000_000) return setLocalError('Max uses must be between 1 and 10,000,000.');
    if (uses < promo.usedCount) return setLocalError(`Max uses can't be below the ${promo.usedCount} redemptions so far.`);
    const expiryIso = never ? null : localInputToIso(expiresAt);
    if (!never && !expiryIso) return setLocalError('Pick an expiry date or choose “Never expires”.');
    const data: AdminUpdatePromoCodeRequest = {};
    if (uses !== promo.maxUses) data.maxUses = uses;
    if (expiryIso !== promo.expiresAt && !(expiryIso && promo.expiresAt && new Date(expiryIso).getTime() === new Date(promo.expiresAt).getTime())) {
      data.expiresAt = expiryIso;
    }
    if (Object.keys(data).length === 0) return setLocalError('Nothing changed.');
    try {
      await save(data, 'Promo code updated.');
    } catch {
      // Shown inline.
    }
  }

  async function setActive(active: boolean) {
    try {
      await save({ active }, active ? 'Promo code reactivated.' : 'Promo code deactivated.');
    } catch (error) {
      toast.error(apiErrorMessage(error, CODES));
      throw error;
    }
  }

  const usedUp = promo.usedCount >= promo.maxUses;

  return (
    <Panel title="Edit" description="Change the limit and expiry, or switch the code off.">
      <label htmlFor={ids.active} className="flex items-center justify-between gap-3 rounded-input border border-border bg-surface-alt/50 px-3 py-2.5">
        <span className="flex flex-col">
          <span className="text-sm font-medium">Active</span>
          <span className="text-xs text-text-muted">
            {usedUp && !promo.active
              ? 'All uses are taken — raise “Max uses” to reactivate.'
              : 'Off = expires right now. On = clears a past expiry.'}
          </span>
        </span>
        <Switch
          id={ids.active}
          checked={promo.active}
          disabled={update.isPending || (usedUp && !promo.active)}
          onCheckedChange={(checked) => {
            if (checked) void setActive(true).catch(() => undefined);
            else setConfirmDeactivate(true);
          }}
        />
      </label>
      <ConfirmDialog
        open={confirmDeactivate}
        onOpenChange={setConfirmDeactivate}
        title={`Deactivate ${promo.code}?`}
        description="The code expires immediately; users who try it get “invalid code”. You can reactivate it later."
        confirmLabel="Deactivate"
        onConfirm={() => setActive(false)}
      />

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor={ids.maxUses}>Max uses</Label>
          <Input
            id={ids.maxUses}
            type="number"
            inputMode="numeric"
            min={Math.max(1, promo.usedCount)}
            max={10_000_000}
            step={1}
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
            className="max-w-48"
          />
          <p className="text-xs text-text-muted">
            <Num value={promo.usedCount} /> used so far.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor={ids.expires}>Expires</Label>
            <label htmlFor={ids.never} className="flex items-center gap-2 text-sm text-text-muted">
              Never expires
              <Switch id={ids.never} size="sm" checked={never} onCheckedChange={(checked) => setNever(checked)} />
            </label>
          </div>
          <Input id={ids.expires} type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} disabled={never} className="max-w-64" />
          {!never ? <UtcHint value={expiresAt} /> : null}
        </div>
        <InlineError message={localError ?? (update.error ? apiErrorMessage(update.error, CODES) : null)} />
        <div>
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            Save changes
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function DeletePromo({ promo }: { promo: AdminPromoCode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const remove = useAdminDeletePromoCode();
  const used = promo.usedCount > 0;

  if (used) {
    return (
      <span className="text-xs text-text-muted" title="Used codes keep their redemption history">
        Used codes can only be deactivated
      </span>
    );
  }

  return (
    <ConfirmDialog
      trigger={
        <Button variant="destructive">
          <Trash2 aria-hidden />
          Delete
        </Button>
      }
      title={`Delete ${promo.code}?`}
      description="The code was never redeemed, so it is removed completely. This can't be undone."
      confirmLabel="Delete code"
      onConfirm={async () => {
        try {
          await remove.mutateAsync({ promoId: promo.id });
        } catch (error) {
          throw new Error(apiErrorMessage(error, { INVALID_STATE: 'This code was redeemed in the meantime — deactivate it instead.' }));
        }
        queryClient.removeQueries({ queryKey: getAdminGetPromoCodeQueryKey(promo.id) });
        await queryClient.invalidateQueries({ queryKey: getAdminListPromoCodesQueryKey() });
        toast.success(`Deleted ${promo.code}.`);
        router.push('/promo-codes');
      }}
    />
  );
}

function Redemptions({ promoId, total }: { promoId: string; total: number }) {
  const router = useRouter();
  const state = useDataTableState({ pageSize: 25 });
  const query = useAdminListPromoRedemptions(
    promoId,
    { page: state.params.page, pageSize: state.params.pageSize },
    { query: { placeholderData: keepPreviousData } },
  );

  return (
    <Panel title="Redemptions" description={`${total.toLocaleString('en-GB')} total · newest first`}>
      <DataTable
        pagination={state.pagination}
        onPaginationChange={state.setPagination}
        columns={redemptionColumns}
        data={query.data?.items}
        rowCount={query.data?.total}
        getRowId={(row) => row.id}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(row) => router.push(`/users/${row.user.id}`)}
        emptyTitle="Not redeemed yet"
        pageSizeOptions={[10, 25, 50, 100]}
      />
    </Panel>
  );
}
