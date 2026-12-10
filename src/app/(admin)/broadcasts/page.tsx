import type { Metadata } from 'next';
import { Suspense } from 'react';

import { BroadcastList } from '@/components/admin/broadcasts/broadcast-list';
import { PageSkeleton } from '@/components/admin/purchases/page-skeleton';

export const metadata: Metadata = { title: 'Broadcasts' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <BroadcastList />
    </Suspense>
  );
}
