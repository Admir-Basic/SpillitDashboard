'use client';

import { Loader2 } from 'lucide-react';
import { useId, useState, type ReactElement, type ReactNode } from 'react';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from './states';

type ConfirmDialogProps = {
  /** Element that opens the dialog (e.g. `<Button variant="destructive">Ban</Button>`). Omit when controlled. */
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** Extra content between the description and the reason field. */
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button (default). Set false for non-destructive confirmations. */
  destructive?: boolean;
  /** Ask for a reason (stored in the AuditLog by the backend). `'required'` blocks confirm until filled. */
  reason?: boolean | 'required';
  reasonLabel?: string;
  reasonPlaceholder?: string;
  /**
   * Runs on confirm with the trimmed reason. Return a promise to show a spinner; if it throws, the
   * dialog stays open and shows the error.
   */
  onConfirm: (reason: string) => unknown | Promise<unknown>;
};

export function ConfirmDialog({
  trigger,
  open: openProp,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  reason: askReason = false,
  reasonLabel = 'Reason',
  reasonPlaceholder = 'Why? This is saved in the audit log.',
  onConfirm,
}: ConfirmDialogProps) {
  const reasonId = useId();
  const [openState, setOpenState] = useState(false);
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = openProp ?? openState;
  const reasonRequired = askReason === 'required';
  const canConfirm = !pending && (!reasonRequired || reason.trim().length > 0);

  function setOpen(next: boolean) {
    if (pending && !next) return;
    if (!next) {
      setReason('');
      setError(null);
    }
    setOpenState(next);
    onOpenChange?.(next);
  }

  async function handleConfirm() {
    if (!canConfirm) return;
    setPending(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      setPending(false);
      setOpen(false);
    } catch (err) {
      setPending(false);
      setError(errorMessage(err));
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {trigger ? <AlertDialogTrigger render={trigger} /> : null}
      <AlertDialogContent className="rounded-card data-[size=default]:sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-lg font-bold">{title}</AlertDialogTitle>
          {description ? <AlertDialogDescription>{description}</AlertDialogDescription> : null}
        </AlertDialogHeader>

        {children}

        {askReason ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor={reasonId}>
              {reasonLabel}
              {reasonRequired ? null : <span className="font-normal text-text-muted">(optional)</span>}
            </Label>
            <Textarea
              id={reasonId}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              maxLength={500}
              rows={3}
              disabled={pending}
            />
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-input bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            // Filled red; text color picked for contrast per theme (PLAN.md §12.2: onLight on the bright
            // dark-theme red, onDark on the deeper light-theme red).
            className={
              destructive
                ? 'bg-danger text-on-light hover:bg-danger/85 light:text-on-dark dark:bg-danger dark:hover:bg-danger/85'
                : undefined
            }
            disabled={!canConfirm}
            onClick={handleConfirm}
          >
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
