import { Skeleton } from '@/components/ui/skeleton';

/** Suspense fallback for the Purchases / Support / Promo codes / Broadcasts pages. */
export function PageSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-56 rounded-input" />
        <Skeleton className="h-4 w-96 max-w-full rounded-input" />
      </div>
      {cards > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: cards }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-card" />
          ))}
        </div>
      ) : null}
      <Skeleton className="h-80 rounded-card" />
    </div>
  );
}
