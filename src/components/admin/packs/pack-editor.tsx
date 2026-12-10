'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';

import {
  getAdminListPackSectionsQueryKey,
  getAdminListPacksQueryKey,
  useAdminDeletePack,
  useAdminGetPack,
} from '@/api/generated/endpoints/admin-content/admin-content';
import type { AdminPackDetail } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { DateTime, Money, Num } from '@/components/admin/format';
import { PageHeader } from '@/components/admin/page-header';
import { StatCard } from '@/components/admin/stat-card';
import { ErrorState } from '@/components/admin/states';
import { ImportExportTab } from '@/components/admin/questions/import-export-tab';
import { PackQuestionsTab } from '@/components/admin/questions/pack-questions-tab';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAdmin } from '@/hooks/use-admin';
import { formatPercent } from '@/lib/format';
import { contentErrorMessage } from './lib';
import { PackFlags } from './pack-badges';
import { PackDetailsForm } from './pack-details-form';

const TABS = ['details', 'questions', 'import'] as const;
type Tab = (typeof TABS)[number];

/** Pack editor (PLAN §10.4): Details · Questions · Import / export. Tab lives in `?tab=`. */
export function PackEditor({ packId }: { packId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const query = useAdminGetPack(packId);
  const remove = useAdminDeletePack();
  const raw = searchParams.get('tab');
  const tab: Tab = (TABS as readonly string[]).includes(raw ?? '') ? (raw as Tab) : 'details';

  const setTab = (next: Tab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'details') params.delete('tab');
    else params.set('tab', next);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const back = (
    <Link href="/packs" className="inline-flex items-center gap-1 hover:text-text">
      <ChevronLeft className="size-4" aria-hidden />
      Packs
    </Link>
  );

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-6">
        <div className="text-sm text-text-muted">{back}</div>
        <Skeleton className="h-10 w-72 rounded-input" />
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-card" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-card" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="flex flex-col gap-6">
        <div className="text-sm text-text-muted">{back}</div>
        <ErrorState
          title="Couldn't load the pack"
          error={query.error}
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  const pack = query.data;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={back}
        title={
          <span className="flex items-center gap-3">
            <span aria-hidden>{pack.emoji ?? '📦'}</span>
            <span className="min-w-0 truncate">{pack.name.en}</span>
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{pack.slug}</span>
            <span aria-hidden>·</span>
            <span>{pack.section ? pack.section.name.en : 'No section'}</span>
            <span aria-hidden>·</span>
            <span>
              Updated <DateTime value={pack.updatedAt} />
            </span>
          </span>
        }
        actions={
          <>
            <PackFlags pack={pack} />
            {pack.isSystem ? null : (
              <ConfirmDialog
                trigger={
                  <Button variant="destructive">
                    <Trash2 aria-hidden />
                    Delete
                  </Button>
                }
                title={`Delete "${pack.name.en}"?`}
                description="A pack nobody has used is deleted for good. If any group owns it, a promo code points at it or its questions were played, it is only deactivated — groups keep what they have."
                confirmLabel="Delete pack"
                onConfirm={async () => {
                  try {
                    const { result } = await remove.mutateAsync({ packId: pack.id });
                    void queryClient.invalidateQueries({ queryKey: getAdminListPacksQueryKey() });
                    void queryClient.invalidateQueries({ queryKey: getAdminListPackSectionsQueryKey() });
                    if (result === 'DELETED') {
                      toast.success('Pack deleted.');
                      router.push('/packs');
                    } else {
                      toast.success('Pack is in use, so it was deactivated instead.');
                      void query.refetch();
                    }
                  } catch (error) {
                    throw new Error(contentErrorMessage(error));
                  }
                }}
              />
            )}
          </>
        }
      />

      <PackStats pack={pack} />

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)} className="gap-6">
        <TabsList className="h-10! rounded-pill bg-surface p-1">
          <TabsTrigger value="details" className="rounded-pill px-4">
            Details
          </TabsTrigger>
          <TabsTrigger value="questions" className="rounded-pill px-4">
            Questions
            <span className="text-xs text-text-muted tabular-nums">{pack.stats.questions.total}</span>
          </TabsTrigger>
          <TabsTrigger value="import" className="rounded-pill px-4">
            Import / export
          </TabsTrigger>
        </TabsList>
        <TabsContent value="details">
          <PackDetailsForm key={pack.updatedAt} pack={pack} />
        </TabsContent>
        <TabsContent value="questions">
          <PackQuestionsTab pack={pack} />
        </TabsContent>
        <TabsContent value="import">
          <ImportExportTab pack={pack} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function PackStats({ pack }: { pack: AdminPackDetail }) {
  const { can } = useAdmin();
  const { questions, unlocks, rating, revenueUsd } = pack.stats;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Questions"
        value={
          <>
            <Num value={questions.active} />
            <span className="text-base text-text-muted">
              {' '}
              / <Num value={questions.total} /> active
            </span>
          </>
        }
      />
      <StatCard
        label="Unlocks"
        value={<Num value={unlocks.total} />}
        hint={`Coins ${unlocks.coins} · IAP ${unlocks.iap} · Free ${unlocks.free} · Promo ${unlocks.promo}`}
      />
      <StatCard
        label="Rating"
        value={rating.share === null ? '—' : `👍 ${formatPercent(rating.share, { fractionDigits: 0 })}`}
        hint={`${rating.up} up · ${rating.down} down`}
      />
      {can(['ADMIN']) ? (
        <StatCard label="IAP revenue" value={<Money amount={revenueUsd} />} hint="Gross, direct pack purchases" />
      ) : (
        <StatCard label="Daily quota" value={<Num value={pack.dailyQuota} />} hint="Questions per day while active" />
      )}
    </div>
  );
}
