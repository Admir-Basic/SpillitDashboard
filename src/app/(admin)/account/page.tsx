import type { Metadata } from 'next';

import { PageHeader } from '@/components/admin/page-header';
import { ChangePasswordCard, ProfileCard, SessionsCard, TwoFactorCard } from './account-cards';

export const metadata: Metadata = { title: 'Account' };

export default function AccountPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Account & security" description="Your admin profile, password, two-factor authentication and sessions." />
      <div className="grid max-w-5xl gap-6 lg:grid-cols-2">
        <ProfileCard />
        <TwoFactorCard />
        <ChangePasswordCard />
        <SessionsCard />
      </div>
    </div>
  );
}
