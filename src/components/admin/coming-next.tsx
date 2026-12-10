import { Sparkles } from 'lucide-react';

import { PageHeader } from './page-header';
import { StatusBadge } from './status-badge';

type ComingNextProps = {
  title: string;
  description: string;
  planRef: string;
};

/** Temporary page body for screens that aren't built yet. */
export function ComingNext({ title, description, planRef }: ComingNextProps) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={title} description={description} actions={<StatusBadge>PLAN.md {planRef}</StatusBadge>} />
      <div className="flex max-w-xl items-start gap-4 rounded-card border border-dashed border-border bg-surface p-6">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-text">
          <Sparkles className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-display text-lg font-bold">Coming next</p>
          <p className="text-sm text-text-muted">This screen is part of Phase 4 and is being built right now.</p>
        </div>
      </div>
    </div>
  );
}
