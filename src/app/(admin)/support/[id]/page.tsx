import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PageSkeleton } from '@/components/admin/purchases/page-skeleton';
import { TicketView } from '@/components/admin/support/ticket-view';

export const metadata: Metadata = { title: 'Ticket' };

export default function Page() {
  return (
    // TicketView reads the id with useParams() — unknown at build time, so it needs a Suspense boundary.
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <TicketView />
    </Suspense>
  );
}
