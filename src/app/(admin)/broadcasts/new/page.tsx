import type { Metadata } from 'next';
import { Suspense } from 'react';

import { BroadcastForm } from '@/components/admin/broadcasts/broadcast-form';
import { PageSkeleton } from '@/components/admin/purchases/page-skeleton';

export const metadata: Metadata = { title: 'New broadcast' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <BroadcastForm />
    </Suspense>
  );
}
