import type { Metadata } from 'next';

import { PageHeader } from '@/components/admin/page-header';
import { UsersTable } from '@/components/admin/users/users-table';

export const metadata: Metadata = { title: 'Users' };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Users"
        description="Search by name, group nickname, user ID or referral code. Click a row for devices, groups, coins, tickets and actions."
      />
      <UsersTable />
    </div>
  );
}
