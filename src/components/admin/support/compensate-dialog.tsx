'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Coins, Loader2 } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import {
  getAdminGetTicketQueryKey,
  getAdminListTicketsQueryKey,
  useAdminReplyToTicket,
} from '@/api/generated/endpoints/admin-support/admin-support';
import { getAdminGetUserQueryKey, useAdminAdjustUserCoins } from '@/api/generated/endpoints/admin-users/admin-users';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatNumber } from '@/lib/format';
import { apiErrorMessage, InlineError } from '@/components/admin/purchases/shared';

const MAX_AMOUNT = 1_000_000;

/**
 * Quick action on the ticket screen: add coins to the ticket's user as compensation
 * (`POST /admin/users/:id/coins`, ledger ADMIN_ADJUSTMENT). One idempotency key per opened dialog,
 * so a retried submit never pays twice.
 */
export function CompensateDialog({
  ticketId,
  userId,
  userName,
  balance,
}: {
  ticketId: string;
  userId: string;
  userName: string;
  balance: number;
}) {
  const queryClient = useQueryClient();
  const amountId = useId();
  const reasonId = useId();
  const noteId = useId();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [logNote, setLogNote] = useState(true);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const adjust = useAdminAdjustUserCoins();
  const note = useAdminReplyToTicket();

  const value = Number(amount);
  const amountValid = Number.isInteger(value) && value >= 1 && value <= MAX_AMOUNT;
  const reasonValid = reason.trim().length >= 3 && reason.trim().length <= 300;
  const pending = adjust.isPending || note.isPending;

  function onOpenChange(next: boolean) {
    if (pending) return;
    if (next) {
      setAmount('');
      setReason(`Compensation for support ticket ${ticketId}`);
      setLogNote(true);
      setIdempotencyKey(crypto.randomUUID());
      adjust.reset();
    }
    setOpen(next);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!amountValid || !reasonValid || pending) return;
    try {
      const result = await adjust.mutateAsync({
        userId,
        data: { amount: value, reason: reason.trim(), idempotencyKey },
      });
      if (result.applied) {
        toast.success(`Added ${formatNumber(value)} coins to ${userName}. New balance: ${formatNumber(result.balance)}.`);
        if (logNote) {
          await note
            .mutateAsync({ ticketId, data: { text: `Compensated ${formatNumber(value)} coins. Reason: ${reason.trim()}`, internal: true } })
            .catch(() => toast.error('Coins were added, but the internal note could not be saved.'));
        }
      } else {
        toast.info('This compensation was already applied — no coins were added twice.');
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getAdminGetTicketQueryKey(ticketId) }),
        queryClient.invalidateQueries({ queryKey: getAdminGetUserQueryKey(userId) }),
        queryClient.invalidateQueries({ queryKey: getAdminListTicketsQueryKey() }),
      ]);
      setOpen(false);
    } catch {
      // Shown inline; the same idempotency key is reused on retry.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <Coins aria-hidden />
            Compensate coins
          </Button>
        }
      />
      <DialogContent className="rounded-card p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-bold">Compensate coins</DialogTitle>
          <DialogDescription>
            Adds coins to {userName} (current balance {formatNumber(balance)}). Saved in the coin ledger and the audit log.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor={amountId}>Coins to add</Label>
            <Input
              id={amountId}
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_AMOUNT}
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 500"
              aria-invalid={amount !== '' && !amountValid}
              autoFocus
              required
            />
            {amount !== '' && !amountValid ? <p className="text-xs text-danger">Whole number between 1 and {formatNumber(MAX_AMOUNT)}.</p> : null}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={reasonId}>Reason</Label>
            <Textarea id={reasonId} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={3} required />
            <p className="text-xs text-text-muted">3–300 characters, stored in the audit log.</p>
          </div>
          <label htmlFor={noteId} className="flex items-center gap-2 text-sm">
            <Checkbox id={noteId} checked={logNote} onCheckedChange={(checked) => setLogNote(Boolean(checked))} />
            Log an internal note on this ticket
          </label>
          <InlineError
            message={adjust.error ? apiErrorMessage(adjust.error, { USER_BANNED: 'This user is banned.', INSUFFICIENT_COINS: 'Not enough coins.' }) : null}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={!amountValid || !reasonValid || pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Coins aria-hidden />}
              Add {amountValid ? formatNumber(value) : ''} coins
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
