import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PageSkeleton } from '@/components/admin/purchases/page-skeleton';
import { SupportInbox } from '@/components/admin/support/inbox';

export const metadata: Metadata = { title: 'Support' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <SupportInbox />
    </Suspense>
  );
}
