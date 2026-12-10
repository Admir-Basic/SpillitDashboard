'use client';

import type { AdminReportBrief } from '@/api/generated/model';
import { DateTime } from '@/components/admin/format';
import { StatusValueBadge } from '@/components/admin/status-badge';
import { IdText, REPORT_STATUS_TONES, SimpleTable, UserLink } from '@/components/admin/users/common';
import { ReportReason, TargetTypeBadge } from './report-badges';

/** Reports listed on a user / group detail page (resolve them in /moderation). */
export function ReportBriefTable({
  reports,
  empty = 'No reports.',
  showReporter = true,
}: {
  reports: AdminReportBrief[];
  empty?: string;
  showReporter?: boolean;
}) {
  return (
    <SimpleTable
      rows={reports}
      getKey={(r) => r.id}
      empty={empty}
      columns={[
        {
          header: 'Target',
          cell: (r) => (
            <span className="flex items-center gap-2">
              <TargetTypeBadge type={r.targetType} />
              <IdText id={r.targetId} />
            </span>
          ),
        },
        { header: 'Reason', cell: (r) => <ReportReason reason={r.reason} /> },
        ...(showReporter ? [{ header: 'Reporter', cell: (r: AdminReportBrief) => <UserLink user={r.reporter} /> }] : []),
        { header: 'Status', cell: (r) => <StatusValueBadge status={r.status} tones={REPORT_STATUS_TONES} /> },
        { header: 'Reported', cell: (r) => <DateTime value={r.createdAt} /> },
      ]}
    />
  );
}
