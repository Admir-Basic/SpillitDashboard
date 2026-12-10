import type { Metadata } from 'next';

import { OverviewDashboard } from '@/components/admin/overview/overview-dashboard';
import { PageHeader } from '@/components/admin/page-header';
import { Welcome } from './welcome';

export const metadata: Metadata = { title: 'Overview' };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Overview" description="Users, activity, revenue and retention at a glance." />
      <Welcome />
      <OverviewDashboard />
    </div>
  );
}
