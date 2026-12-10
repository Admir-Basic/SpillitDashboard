import type { Metadata } from 'next';

import { AdminsTabs } from '@/components/admin/admins/admins-tabs';
import { PageHeader } from '@/components/admin/page-header';

export const metadata: Metadata = { title: 'Admins' };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Admins" description="Admin accounts, roles and 2FA — plus the audit log of every admin action. Owners only." />
      <AdminsTabs />
    </div>
  );
}
