import { CircleAlert, Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { isApiError } from '@/api/client';
import { cn } from '@/lib/utils';

/** Human message for any thrown error (ApiError carries the backend `message`). */
export function errorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (isApiError(error)) {
    if (error.status === 403) return "Your role doesn't allow this.";
    if (error.status === 502 || error.status === 504) return "The Spillit API isn't reachable right now.";
    return error.message || fallback;
  }
  if (error instanceof TypeError) return 'Network error — check your connection.';
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

type StateProps = {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ title, description, icon: Icon = Inbox, action, className }: StateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-6 py-12 text-center', className)}>
      <span className="mb-1 flex size-11 items-center justify-center rounded-full bg-surface-alt text-text-muted">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="font-display text-lg font-bold">{title}</p>
      {description ? <p className="max-w-sm text-sm text-text-muted">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Couldn't load data",
  error,
  action,
  className,
}: Omit<StateProps, 'title' | 'description' | 'icon'> & { title?: string; error?: unknown }) {
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center gap-2 px-6 py-12 text-center', className)}>
      <span className="mb-1 flex size-11 items-center justify-center rounded-full bg-danger-soft text-danger">
        <CircleAlert className="size-5" aria-hidden />
      </span>
      <p className="font-display text-lg font-bold">{title}</p>
      <p className="max-w-sm text-sm text-text-muted">{errorMessage(error)}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
