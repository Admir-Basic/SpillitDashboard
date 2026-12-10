import type { Metadata } from 'next';
import { Suspense } from 'react';

import { EditBroadcast } from '@/components/admin/broadcasts/edit-broadcast';
import { PageSkeleton } from '@/components/admin/purchases/page-skeleton';

export const metadata: Metadata = { title: 'Edit broadcast' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <EditBroadcast />
    </Suspense>
  );
}
