'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';

import { useAdminGetBroadcast } from '@/api/generated/endpoints/admin-ops/admin-ops';
import { PageSkeleton } from '@/components/admin/purchases/page-skeleton';
import { EmptyState, ErrorState } from '@/components/admin/states';
import { Button } from '@/components/ui/button';
import { BroadcastForm } from './broadcast-form';

/** /broadcasts/[id] — edit an unsent broadcast (a sent one can't change anymore). */
export function EditBroadcast() {
  const { id } = useParams<{ id: string }>();
  const query = useAdminGetBroadcast(id);

  if (query.isPending) return <PageSkeleton cards={0} />;
  if (query.isError) return <ErrorState error={query.error} action={<Button onClick={() => void query.refetch()}>Retry</Button>} />;
  if (query.data.status === 'SENT') {
    return (
      <EmptyState
        title="This broadcast was already sent"
        description="Sent broadcasts can't be edited. Create a new one instead."
        action={
          <Button nativeButton={false} render={<Link href="/broadcasts" />}>
            Back to broadcasts
          </Button>
        }
      />
    );
  }
  // key: a fresh form when the loaded broadcast changes.
  return <BroadcastForm key={query.data.id} initial={query.data} />;
}
