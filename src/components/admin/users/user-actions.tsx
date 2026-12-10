'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Ban, BellRing, Coins, Crown, ShieldCheck, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';

import {
  getAdminGetUserQueryKey,
  getAdminListUsersQueryKey,
  useAdminAdjustUserCoins,
  useAdminBanUser,
  useAdminDeleteUser,
  useAdminSendUserPush,
  useAdminSetUserPremium,
  useAdminUnbanUser,
} from '@/api/generated/endpoints/admin-users/admin-users';
import type { AdminUserDetail } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { actionErrorMessage, rethrowReadable } from './common';
import { Field, FormDialog } from './form-dialog';

const MAX_COINS = 1_000_000;

/** Shared cache refresh after any user mutation. */
function useRefreshUser(userId: string) {
  const queryClient = useQueryClient();
  return (detail?: AdminUserDetail) => {
    if (detail) queryClient.setQueryData(getAdminGetUserQueryKey(userId), detail);
    void queryClient.invalidateQueries({ queryKey: getAdminGetUserQueryKey(userId) });
    void queryClient.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
  };
}

export function UserActions({ user }: { user: AdminUserDetail }) {
  const p = user.profile;
  const deleted = p.status === 'deleted';
  if (deleted) {
    return <p className="text-sm text-text-muted">The account is deleted — no actions available.</p>;
  }
  return (
    <>
      <AdjustCoinsDialog userId={p.id} balance={p.coinBalance} />
      <PremiumAction userId={p.id} isPremium={p.isPremium} premiumSource={p.premiumSource} />
      <SendPushDialog userId={p.id} hasPushDevice={user.devices.some((d) => d.hasPushToken)} />
      {p.status === 'banned' ? <UnbanAction userId={p.id} /> : <BanAction userId={p.id} />}
      <DeleteAccountAction userId={p.id} name={p.displayName} />
    </>
  );
}

// ───────────────────────────── Coins ─────────────────────────────

function AdjustCoinsDialog({ userId, balance }: { userId: string; balance: number }) {
  const ids = useId();
  const refresh = useRefreshUser(userId);
  const mutation = useAdminAdjustUserCoins();
  const [direction, setDirection] = useState<'add' | 'remove'>('add');
  const [amountText, setAmountText] = useState('');
  const [reason, setReason] = useState('');
  const [allowNegative, setAllowNegative] = useState(false);
  // One key per dialog session: a retry after a network error can't apply the adjustment twice.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const amount = Number.parseInt(amountText, 10);
  const validAmount = Number.isInteger(amount) && amount > 0 && amount <= MAX_COINS && /^\d+$/.test(amountText.trim());
  const signed = validAmount ? (direction === 'add' ? amount : -amount) : 0;
  const after = balance + signed;
  const validReason = reason.trim().length >= 3;
  const wouldGoNegative = after < 0;

  function reset() {
    setDirection('add');
    setAmountText('');
    setReason('');
    setAllowNegative(false);
    setIdempotencyKey(crypto.randomUUID());
  }

  return (
    <FormDialog
      trigger={
        <Button variant="outline">
          <Coins aria-hidden />
          Adjust coins
        </Button>
      }
      title="Adjust coins"
      description={
        <>
          Current balance: <strong className="text-sun-text tabular-nums">{formatNumber(balance)}</strong> coins. Saved in the
          coin ledger and the audit log.
        </>
      }
      submitLabel={direction === 'add' ? 'Add coins' : 'Remove coins'}
      canSubmit={validAmount && validReason && (!wouldGoNegative || allowNegative)}
      onClosed={reset}
      onSubmit={async () => {
        const result = await mutation.mutateAsync({
          userId,
          data: { amount: signed, reason: reason.trim(), idempotencyKey, allowNegative: allowNegative || undefined },
        });
        refresh();
        if (result.applied) {
          toast.success(`${signed > 0 ? 'Added' : 'Removed'} ${formatNumber(Math.abs(signed))} coins`, {
            description: `New balance: ${formatNumber(result.balance)}`,
          });
        } else {
          toast.info('This adjustment was already applied', { description: `Balance: ${formatNumber(result.balance)}` });
        }
      }}
    >
      <div role="radiogroup" aria-label="Direction" className="grid grid-cols-2 gap-1 rounded-pill bg-surface-alt p-1">
        {(['add', 'remove'] as const).map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={direction === d}
            onClick={() => setDirection(d)}
            className={cn(
              'rounded-pill px-3 py-1.5 text-sm font-semibold text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-ring',
              direction === d && (d === 'add' ? 'bg-accent text-on-accent' : 'bg-danger text-on-light light:text-on-dark'),
            )}
          >
            {d === 'add' ? '+ Add' : '− Remove'}
          </button>
        ))}
      </div>
      <Field
        label="Amount"
        htmlFor={`${ids}-amount`}
        hint={
          validAmount ? (
            <>
              Balance after: <span className={cn('font-semibold tabular-nums', wouldGoNegative && 'text-danger')}>{formatNumber(after)}</span>
            </>
          ) : (
            `Whole number, 1 – ${formatNumber(MAX_COINS)}`
          )
        }
      >
        <Input
          id={`${ids}-amount`}
          inputMode="numeric"
          autoComplete="off"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value.replace(/[^\d]/g, ''))}
          placeholder="e.g. 100"
          autoFocus
        />
      </Field>
      <Field label="Reason" htmlFor={`${ids}-reason`} hint={`${reason.trim().length}/300 · min. 3 characters, shown in the audit log`}>
        <Textarea
          id={`${ids}-reason`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
          rows={2}
          placeholder="e.g. Compensation for ticket #1234"
        />
      </Field>
      <label className="flex items-start gap-3 rounded-input bg-surface-alt px-3 py-2.5 text-sm">
        <Switch checked={allowNegative} onCheckedChange={setAllowNegative} className="mt-0.5" />
        <span className="flex flex-col gap-0.5">
          <span className="font-medium">Allow negative balance</span>
          <span className="text-xs text-text-muted">
            Needed to take back coins the user already spent (e.g. after a refund).
          </span>
        </span>
      </label>
      {wouldGoNegative && !allowNegative && validAmount ? (
        <p className="text-xs text-danger">The balance would go below zero — turn on “Allow negative balance” to continue.</p>
      ) : null}
    </FormDialog>
  );
}

// ───────────────────────────── Premium ─────────────────────────────

function PremiumAction({ userId, isPremium, premiumSource }: { userId: string; isPremium: boolean; premiumSource: string | null }) {
  const refresh = useRefreshUser(userId);
  const mutation = useAdminSetUserPremium();
  const grant = !isPremium;

  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline">
          <Crown aria-hidden />
          {grant ? 'Grant premium' : 'Revoke premium'}
        </Button>
      }
      destructive={!grant}
      title={grant ? 'Grant premium profile?' : 'Revoke premium profile?'}
      description={
        grant
          ? 'The user gets premium profile perks right away (source: Admin). Saved in the audit log.'
          : premiumSource === 'IAP'
            ? 'This premium was bought in the store. Revoking it here does not refund the purchase — the store subscription stays active.'
            : 'The user loses premium profile perks right away. Saved in the audit log.'
      }
      confirmLabel={grant ? 'Grant premium' : 'Revoke premium'}
      onConfirm={async () => {
        try {
          const detail = await mutation.mutateAsync({ userId, data: { grant } });
          refresh(detail);
          toast.success(grant ? 'Premium granted' : 'Premium revoked');
        } catch (err) {
          toast.error(actionErrorMessage(err));
          rethrowReadable(err);
        }
      }}
    />
  );
}

// ───────────────────────────── Push ─────────────────────────────

function SendPushDialog({ userId, hasPushDevice }: { userId: string; hasPushDevice: boolean }) {
  const ids = useId();
  const mutation = useAdminSendUserPush();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const valid = title.trim().length > 0 && title.length <= 80 && body.trim().length > 0 && body.length <= 300;

  return (
    <FormDialog
      trigger={
        <Button variant="outline">
          <BellRing aria-hidden />
          Send push
        </Button>
      }
      title="Send a push notification"
      description={
        hasPushDevice
          ? 'Goes to every device of this user with notifications on. Saved in the audit log.'
          : 'This user has no device with a push token — the notification will not arrive.'
      }
      submitLabel="Send push"
      canSubmit={valid}
      onClosed={() => {
        setTitle('');
        setBody('');
      }}
      onSubmit={async () => {
        await mutation.mutateAsync({ userId, data: { title: title.trim(), body: body.trim() } });
        toast.success('Push notification queued');
      }}
    >
      <Field label="Title" htmlFor={`${ids}-title`} hint={`${title.length}/80`}>
        <Input id={`${ids}-title`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} autoFocus />
      </Field>
      <Field label="Message" htmlFor={`${ids}-body`} hint={`${body.length}/300`}>
        <Textarea id={`${ids}-body`} value={body} onChange={(e) => setBody(e.target.value)} maxLength={300} rows={3} />
      </Field>
    </FormDialog>
  );
}

// ───────────────────────────── Ban ─────────────────────────────

function BanAction({ userId }: { userId: string }) {
  const refresh = useRefreshUser(userId);
  const mutation = useAdminBanUser();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="destructive">
          <Ban aria-hidden />
          Ban
        </Button>
      }
      title="Ban this user?"
      description="They are signed out on every device and can't use the app until unbanned. Their groups and data stay."
      confirmLabel="Ban user"
      reason="required"
      reasonPlaceholder="Why? (min. 3 characters, saved in the audit log)"
      onConfirm={async (reason) => {
        if (reason.length < 3) throw new Error('The reason needs at least 3 characters.');
        try {
          const detail = await mutation.mutateAsync({ userId, data: { reason } });
          refresh(detail);
          toast.success('User banned');
        } catch (err) {
          toast.error(actionErrorMessage(err));
          rethrowReadable(err);
        }
      }}
    />
  );
}

function UnbanAction({ userId }: { userId: string }) {
  const refresh = useRefreshUser(userId);
  const mutation = useAdminUnbanUser();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline">
          <ShieldCheck aria-hidden />
          Unban
        </Button>
      }
      destructive={false}
      title="Unban this user?"
      description="They can sign in and use the app again."
      confirmLabel="Unban"
      onConfirm={async () => {
        try {
          const detail = await mutation.mutateAsync({ userId });
          refresh(detail);
          toast.success('User unbanned');
        } catch (err) {
          toast.error(actionErrorMessage(err));
          rethrowReadable(err);
        }
      }}
    />
  );
}

// ───────────────────────────── Delete ─────────────────────────────

const DELETE_WORD = 'DELETE';

function DeleteAccountAction({ userId, name }: { userId: string; name: string | null }) {
  const ids = useId();
  const refresh = useRefreshUser(userId);
  const mutation = useAdminDeleteUser();
  const [finalOpen, setFinalOpen] = useState(false);
  const [typed, setTyped] = useState('');

  return (
    <>
      <ConfirmDialog
        trigger={
          <Button variant="destructive">
            <Trash2 aria-hidden />
            Delete account
          </Button>
        }
        title={`Delete ${name ? `“${name}”` : 'this account'}?`}
        description="The profile is anonymised, sign-ins and push tokens are removed and the user leaves every group (group admin passes to the longest-standing member; empty groups are deleted)."
        confirmLabel="Continue"
        onConfirm={() => {
          setTyped('');
          setFinalOpen(true);
        }}
      />
      <ConfirmDialog
        open={finalOpen}
        onOpenChange={setFinalOpen}
        title="This can't be undone"
        description={
          <>
            Type <strong className="font-mono text-text">{DELETE_WORD}</strong> to permanently delete the account.
          </>
        }
        confirmLabel="Delete account"
        onConfirm={async () => {
          if (typed.trim() !== DELETE_WORD) throw new Error(`Type ${DELETE_WORD} to confirm.`);
          try {
            const detail = await mutation.mutateAsync({ userId });
            refresh(detail);
            toast.success('Account deleted');
          } catch (err) {
            toast.error(actionErrorMessage(err));
            rethrowReadable(err);
          }
        }}
      >
        <Input
          id={`${ids}-confirm`}
          aria-label={`Type ${DELETE_WORD} to confirm`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={DELETE_WORD}
          autoComplete="off"
          autoFocus
        />
      </ConfirmDialog>
    </>
  );
}
