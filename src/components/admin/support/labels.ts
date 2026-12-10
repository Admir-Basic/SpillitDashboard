import type { AdminTicketCategory, AdminTicketPriority, AdminTicketStatus } from '@/api/generated/model';
import type { BadgeTone } from '@/components/admin/status-badge';

export const STATUS_ORDER: AdminTicketStatus[] = ['OPEN', 'PENDING_USER', 'RESOLVED', 'CLOSED'];

export const STATUS_LABELS: Record<AdminTicketStatus, string> = {
  OPEN: 'Open',
  PENDING_USER: 'Waiting on user',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

export const STATUS_TONES: Record<AdminTicketStatus, BadgeTone> = {
  OPEN: 'pink',
  PENDING_USER: 'warning',
  RESOLVED: 'success',
  CLOSED: 'neutral',
};

export const PRIORITY_ORDER: AdminTicketPriority[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

export const PRIORITY_LABELS: Record<AdminTicketPriority, string> = {
  LOW: 'Low',
  NORMAL: 'Normal',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export const PRIORITY_TONES: Record<AdminTicketPriority, BadgeTone> = {
  LOW: 'neutral',
  NORMAL: 'info',
  HIGH: 'warning',
  URGENT: 'danger',
};

/** Ticket sources in the app (PLAN.md §10.6). */
export const CATEGORY_LABELS: Record<AdminTicketCategory, string> = {
  BUG: 'Bug report',
  FEEDBACK: 'Idea / question',
  CONTACT: 'Contact',
  PACK_PROBLEM: 'Pack problem',
  REPORT_USER: 'User report',
  REPORT_QUESTION: 'Question report',
  PAYMENT: 'Payment',
  DELETE_ACCOUNT: 'Account deletion',
};

export const CATEGORY_EMOJI: Record<AdminTicketCategory, string> = {
  BUG: '🐞',
  FEEDBACK: '💡',
  CONTACT: '✉️',
  PACK_PROBLEM: '📦',
  REPORT_USER: '🚩',
  REPORT_QUESTION: '❓',
  PAYMENT: '💳',
  DELETE_ACCOUNT: '🗑️',
};
