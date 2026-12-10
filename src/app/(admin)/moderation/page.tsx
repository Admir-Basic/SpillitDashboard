import type { Metadata } from 'next';

import { ModerationTabs } from '@/components/admin/moderation/moderation-tabs';
import { PageHeader } from '@/components/admin/page-header';

export const metadata: Metadata = { title: 'Moderation' };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Moderation"
        description="Reported messages, questions, users and groups; the lowest-rated pack questions; and the banned-word lists."
      />
      <ModerationTabs />
    </div>
  );
}
