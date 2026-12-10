'use client';

import { Loader2 } from 'lucide-react';
import { useState, type FormEvent, type ReactElement, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { actionErrorMessage } from './common';

type FormDialogProps = {
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  submitLabel: string;
  /** Disable submit (client-side validation). */
  canSubmit?: boolean;
  /** Runs on submit. Throw to keep the dialog open and show the (mapped) error. Return false to keep it open silently. */
  onSubmit: () => Promise<unknown> | unknown;
  /** Called after the dialog fully closes (reset your form here). */
  onClosed?: () => void;
  errorOverrides?: Record<string, string>;
  className?: string;
};

/** Small form-in-a-dialog (adjust coins, push, create admin, grant pack…). */
export function FormDialog({
  trigger,
  open: openProp,
  onOpenChange,
  title,
  description,
  children,
  submitLabel,
  canSubmit = true,
  onSubmit,
  onClosed,
  errorOverrides,
  className,
}: FormDialogProps) {
  const [openState, setOpenState] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = openProp ?? openState;

  function setOpen(next: boolean) {
    if (pending && !next) return;
    if (!next) {
      setError(null);
      onClosed?.();
    }
    setOpenState(next);
    onOpenChange?.(next);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit || pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await onSubmit();
      setPending(false);
      if (result !== false) setOpen(false);
    } catch (err) {
      setPending(false);
      setError(actionErrorMessage(err, errorOverrides));
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger render={trigger} /> : null}
      <DialogContent className={cn('rounded-card sm:max-w-md', className)}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold">{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          {children}
          {error ? (
            <p role="alert" className="rounded-input bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </p>
          ) : null}
          <DialogFooter className="rounded-b-card">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSubmit || pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Label + control + hint/counter row used inside FormDialog. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  optional,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="flex items-center gap-1.5 text-sm font-medium">
        {label}
        {optional ? <span className="font-normal text-text-muted">(optional)</span> : null}
      </label>
      {children}
      {hint ? <p className="text-xs text-text-muted">{hint}</p> : null}
    </div>
  );
}
