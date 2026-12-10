import type { AdminTicketCategory, AdminTicketPriority, AdminTicketStatus } from '@/api/generated/model';
import { StatusBadge } from '@/components/admin/status-badge';
import { CATEGORY_EMOJI, CATEGORY_LABELS, PRIORITY_LABELS, PRIORITY_TONES, STATUS_LABELS, STATUS_TONES } from './labels';

export function TicketStatusBadge({ status }: { status: AdminTicketStatus }) {
  return (
    <StatusBadge tone={STATUS_TONES[status]} dot={status === 'OPEN' || status === 'PENDING_USER'}>
      {STATUS_LABELS[status]}
    </StatusBadge>
  );
}

export function TicketPriorityBadge({ priority }: { priority: AdminTicketPriority }) {
  return <StatusBadge tone={PRIORITY_TONES[priority]}>{PRIORITY_LABELS[priority]}</StatusBadge>;
}

export function TicketCategoryBadge({ category }: { category: AdminTicketCategory }) {
  return (
    <StatusBadge tone="primary">
      <span aria-hidden>{CATEGORY_EMOJI[category]}</span>
      {CATEGORY_LABELS[category]}
    </StatusBadge>
  );
}
