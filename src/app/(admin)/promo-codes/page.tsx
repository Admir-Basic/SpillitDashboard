import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PromoList } from '@/components/admin/promo-codes/promo-list';
import { PageSkeleton } from '@/components/admin/purchases/page-skeleton';

export const metadata: Metadata = { title: 'Promo codes' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <PromoList />
    </Suspense>
  );
}
