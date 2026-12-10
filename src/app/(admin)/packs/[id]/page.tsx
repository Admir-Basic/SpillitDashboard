import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PackEditor } from '@/components/admin/packs/pack-editor';
import { Skeleton } from '@/components/ui/skeleton';

export const metadata: Metadata = { title: 'Pack' };

function EditorFallback() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-4 w-20 rounded-input" />
      <Skeleton className="h-10 w-72 rounded-input" />
      <Skeleton className="h-96 rounded-card" />
    </div>
  );
}

/** Pack editor. Params are runtime data (cacheComponents) → resolved inside Suspense. */
export default function PackPage({ params }: PageProps<'/packs/[id]'>) {
  return (
    <Suspense fallback={<EditorFallback />}>
      {params.then(({ id }) => (
        <PackEditor packId={id} />
      ))}
    </Suspense>
  );
}
