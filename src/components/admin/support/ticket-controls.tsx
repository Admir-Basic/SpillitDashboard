'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, UserMinus, UserPlus } from 'lucide-react';
import { useId } from 'react';
import { toast } from 'sonner';

import {
  getAdminGetTicketQueryKey,
  getAdminListTicketsQueryKey,
  useAdminUpdateTicket,
} from '@/api/generated/endpoints/admin-support/admin-support';
import type { AdminSupportTicket, AdminTicketPriority, AdminTicketStatus, AdminUpdateTicketRequest } from '@/api/generated/model';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useAdmin } from '@/hooks/use-admin';
import { apiErrorMessage, OptionSelect } from '@/components/admin/purchases/shared';
import { useAssignableAdmins } from './assignees';
import { PRIORITY_LABELS, PRIORITY_ORDER, STATUS_LABELS, STATUS_ORDER } from './labels';

const UNASSIGNED = '__unassigned__';

const STATUS_OPTIONS = STATUS_ORDER.map((value) => ({ value, label: STATUS_LABELS[value] }));
const PRIORITY_OPTIONS = PRIORITY_ORDER.map((value) => ({ value, label: PRIORITY_LABELS[value] }));

/** Status / priority / assignee for one ticket (`PATCH /admin/support/tickets/:id`). */
export function TicketControls({ ticket }: { ticket: AdminSupportTicket }) {
  const ids = { status: useId(), priority: useId(), assignee: useId() };
  const queryClient = useQueryClient();
  const { admin } = useAdmin();
  const { admins } = useAssignableAdmins();
  const update = useAdminUpdateTicket();

  async function patch(data: AdminUpdateTicketRequest, success: string) {
    try {
      await update.mutateAsync({ ticketId: ticket.id, data });
      toast.success(success);
    } catch (error) {
      toast.error(apiErrorMessage(error, { INVALID_CHOICE: 'That admin is unknown or disabled.' }));
    } finally {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getAdminGetTicketQueryKey(ticket.id) }),
        queryClient.invalidateQueries({ queryKey: getAdminListTicketsQueryKey() }),
      ]);
    }
  }

  const assignedToMe = Boolean(admin && ticket.assignedAdminId === admin.id);

  // OWNER gets the full admin list; everyone else (403 on the list) gets "Assign to me" / "Unassign".
  const assigneeOptions = admins
    ? [
        { value: UNASSIGNED, label: 'Unassigned' },
        ...admins.map((a) => ({ value: a.id, label: a.id === admin?.id ? `${a.email} (you)` : a.email })),
        ...(ticket.assignedAdminId && !admins.some((a) => a.id === ticket.assignedAdminId)
          ? [{ value: ticket.assignedAdminId, label: ticket.assignedAdminEmail ?? 'Unknown admin' }]
          : []),
      ]
    : null;

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-card border border-border bg-surface p-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={ids.status} className="text-xs text-text-muted">
          Status
        </Label>
        <OptionSelect
          id={ids.status}
          ariaLabel="Status"
          value={ticket.status}
          options={STATUS_OPTIONS}
          disabled={update.isPending}
          onChange={(value) => {
            if (value !== ticket.status) void patch({ status: value as AdminTicketStatus }, `Status: ${STATUS_LABELS[value as AdminTicketStatus]}.`);
          }}
          className="w-44"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={ids.priority} className="text-xs text-text-muted">
          Priority
        </Label>
        <OptionSelect
          id={ids.priority}
          ariaLabel="Priority"
          value={ticket.priority}
          options={PRIORITY_OPTIONS}
          disabled={update.isPending}
          onChange={(value) => {
            if (value !== ticket.priority) void patch({ priority: value as AdminTicketPriority }, `Priority: ${PRIORITY_LABELS[value as AdminTicketPriority]}.`);
          }}
          className="w-32"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={ids.assignee} className="text-xs text-text-muted">
          Assignee
        </Label>
        {assigneeOptions ? (
          <OptionSelect
            id={ids.assignee}
            ariaLabel="Assignee"
            value={ticket.assignedAdminId ?? UNASSIGNED}
            options={assigneeOptions}
            disabled={update.isPending}
            onChange={(value) => {
              const next = value === UNASSIGNED ? null : value;
              if (next === ticket.assignedAdminId) return;
              void patch({ assignedAdminId: next }, next ? 'Ticket assigned.' : 'Ticket unassigned.');
            }}
            className="w-64"
          />
        ) : (
          <div className="flex h-8 items-center gap-2">
            <span id={ids.assignee} className="max-w-56 truncate text-sm">
              {ticket.assignedAdminEmail ? (assignedToMe ? `${ticket.assignedAdminEmail} (you)` : ticket.assignedAdminEmail) : <span className="text-text-muted">Unassigned</span>}
            </span>
            {admin && !assignedToMe ? (
              <Button size="sm" variant="outline" disabled={update.isPending} onClick={() => patch({ assignedAdminId: admin.id }, 'Assigned to you.')}>
                <UserPlus aria-hidden />
                Assign to me
              </Button>
            ) : null}
            {ticket.assignedAdminId ? (
              <Button size="sm" variant="ghost" disabled={update.isPending} onClick={() => patch({ assignedAdminId: null }, 'Ticket unassigned.')}>
                <UserMinus aria-hidden />
                Unassign
              </Button>
            ) : null}
          </div>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        {update.isPending ? <Loader2 className="size-4 animate-spin text-text-muted" aria-label="Saving" /> : null}
        {ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED' ? (
          <Button variant="secondary" disabled={update.isPending} onClick={() => patch({ status: 'RESOLVED' }, 'Marked as resolved.')}>
            <CheckCircle2 aria-hidden />
            Mark resolved
          </Button>
        ) : null}
      </div>
    </div>
  );
}
