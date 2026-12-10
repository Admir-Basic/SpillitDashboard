import type { Metadata } from 'next';

import { PageHeader } from '@/components/admin/page-header';
import { CreatePackDialog } from '@/components/admin/packs/create-pack-dialog';
import { PacksTable } from '@/components/admin/packs/packs-table';
import { SectionsManager } from '@/components/admin/packs/sections-manager';

export const metadata: Metadata = { title: 'Packs' };

export default function PacksPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Packs"
        description="Question packs and the sections they're shown in. Click a pack to edit its details, questions and import/export."
        actions={<CreatePackDialog />}
      />
      <PacksTable />
      <div className="max-w-3xl">
        <SectionsManager />
      </div>
    </div>
  );
}
