import type { Metadata } from 'next';
import { Suspense } from 'react';

import { DetailSkeleton } from '@/components/admin/users/common';
import { UserDetail } from '@/components/admin/users/user-detail';

export const metadata: Metadata = { title: 'User' };

export default function Page({ params }: PageProps<'/users/[id]'>) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      {params.then(({ id }) => (
        <UserDetail id={id} />
      ))}
    </Suspense>
  );
}
