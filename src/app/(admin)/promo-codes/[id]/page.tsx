import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PromoDetail } from '@/components/admin/promo-codes/promo-detail';
import { PageSkeleton } from '@/components/admin/purchases/page-skeleton';

export const metadata: Metadata = { title: 'Promo code' };

export default function Page() {
  return (
    // PromoDetail reads the id with useParams() — unknown at build time, so it needs a Suspense boundary.
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <PromoDetail />
    </Suspense>
  );
}
