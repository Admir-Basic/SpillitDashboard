import type { Metadata } from 'next';

import { PageHeader } from '@/components/admin/page-header';
import { QuestionsOverview } from '@/components/admin/questions/questions-overview';

export const metadata: Metadata = { title: 'Questions' };

export default function QuestionsPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Questions"
        description="Search every question across all packs, the question-of-the-day pool and the calendar of pinned questions."
      />
      <QuestionsOverview />
    </div>
  );
}
