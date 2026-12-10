import type { Metadata } from 'next';

import { GroupsTable } from '@/components/admin/groups/groups-table';
import { PageHeader } from '@/components/admin/page-header';

export const metadata: Metadata = { title: 'Groups' };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Groups"
        description="Search by name, short ID, invite code or member nickname. Click a row for members, questions, packs and reports."
      />
      <GroupsTable />
    </div>
  );
}
