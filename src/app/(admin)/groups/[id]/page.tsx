import type { Metadata } from 'next';
import { Suspense } from 'react';

import { GroupDetail } from '@/components/admin/groups/group-detail';
import { DetailSkeleton } from '@/components/admin/users/common';

export const metadata: Metadata = { title: 'Group' };

export default function Page({ params }: PageProps<'/groups/[id]'>) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      {params.then(({ id }) => (
        <GroupDetail id={id} />
      ))}
    </Suspense>
  );
}
