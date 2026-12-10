'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Gavel } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';

import { getAdminListGroupsQueryKey } from '@/api/generated/endpoints/admin-groups/admin-groups';
import { getAdminListReportsQueryKey, useAdminResolveReport } from '@/api/generated/endpoints/admin-moderation/admin-moderation';
import { getAdminListUsersQueryKey } from '@/api/generated/endpoints/admin-users/admin-users';
import type { AdminReportItem, AdminResolveReportRequestAction } from '@/api/generated/model';
import { Field, FormDialog } from '@/components/admin/users/form-dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { banTarget, deleteEffect, deleteLabel } from './report-target';

export function ResolveReportDialog({ report }: { report: AdminReportItem }) {
  const ids = useId();
  const queryClient = useQueryClient();
  const mutation = useAdminResolveReport();
  const [action, setAction] = useState<AdminResolveReportRequestAction>('DISMISS');
  const [note, setNote] = useState('');

  const ban = banTarget(report);
  const others = Math.max(0, report.openReportsOnTarget - 1);
  const removeLabel = deleteLabel(report);
  const alreadyRemoved =
    (report.targetType === 'PHOTO' && report.target.photo?.removed === true) ||
    (report.targetType === 'ANSWER' && report.target.answer?.removed === true);
  const options: { value: AdminResolveReportRequestAction; title: string; description: string; disabled?: boolean; danger?: boolean }[] = [
    { value: 'DISMISS', title: 'Dismiss', description: 'Nothing wrong here — close the report without action.' },
    {
      value: 'DELETE_CONTENT',
      title: removeLabel,
      description: deleteEffect(report),
      danger: true,
      disabled: !report.target.exists || alreadyRemoved,
    },
    {
      value: 'BAN_USER',
      title: 'Ban user',
      description: ban.ok ? `Bans ${ban.label} and signs them out everywhere.` : ban.reason,
      danger: true,
      disabled: !ban.ok,
    },
  ];

  return (
    <FormDialog
      trigger={
        <Button size="sm" variant="outline">
          <Gavel aria-hidden />
          Resolve
        </Button>
      }
      title="Resolve report"
      description={
        others > 0
          ? `This also closes ${others} other open report${others === 1 ? '' : 's'} on the same target.`
          : 'Saved in the audit log.'
      }
      submitLabel={action === 'DISMISS' ? 'Dismiss report' : action === 'DELETE_CONTENT' ? removeLabel : 'Ban user'}
      canSubmit={!options.find((o) => o.value === action)?.disabled}
      onClosed={() => {
        setAction('DISMISS');
        setNote('');
      }}
      onSubmit={async () => {
        const result = await mutation.mutateAsync({
          reportId: report.id,
          data: { action, note: note.trim() || undefined },
        });
        void queryClient.invalidateQueries({ queryKey: getAdminListReportsQueryKey() });
        if (action !== 'DISMISS') {
          void queryClient.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
          void queryClient.invalidateQueries({ queryKey: getAdminListGroupsQueryKey() });
          // Detail pages of the affected user/group refetch on next visit.
          void queryClient.invalidateQueries({
            predicate: (q) => typeof q.queryKey[0] === 'string' && /^\/v1\/admin\/(users|groups)\//.test(q.queryKey[0]),
          });
        }
        toast.success(action === 'DISMISS' ? 'Report dismissed' : 'Report actioned', {
          description: result.alsoResolved > 0 ? `${result.alsoResolved} other report(s) on the same target closed too.` : undefined,
        });
      }}
    >
      <div role="radiogroup" aria-label="Action" className="flex flex-col gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={action === o.value}
            disabled={o.disabled}
            onClick={() => setAction(o.value)}
            className={cn(
              'flex flex-col gap-0.5 rounded-input border border-border px-3 py-2.5 text-left outline-none transition-colors',
              'hover:bg-surface-alt focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
              action === o.value && (o.danger ? 'border-danger bg-danger-soft' : 'border-primary bg-primary-soft'),
            )}
          >
            <span className={cn('text-sm font-semibold', action === o.value && o.danger && 'text-danger')}>{o.title}</span>
            <span className="text-xs text-text-muted">{o.description}</span>
          </button>
        ))}
      </div>
      <Field label="Note" optional htmlFor={`${ids}-note`} hint={`${note.length}/500 · saved in the audit log`}>
        <Textarea id={`${ids}-note`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} />
      </Field>
    </FormDialog>
  );
}
