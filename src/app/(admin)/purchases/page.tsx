import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PurchasesView } from '@/components/admin/purchases/purchases-view';
import { PageSkeleton } from '@/components/admin/purchases/page-skeleton';

export const metadata: Metadata = { title: 'Purchases' };

export default function Page() {
  return (
    // The view reads the current date (period presets) → render it at request time, not in the static shell.
    <Suspense fallback={<PageSkeleton />}>
      <PurchasesView />
    </Suspense>
  );
}
