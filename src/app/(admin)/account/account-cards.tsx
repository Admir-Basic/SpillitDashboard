'use client';

import { useMutation } from '@tanstack/react-query';
import { Check, Copy, KeyRound, Loader2, LogOut, ShieldCheck, ShieldOff } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';

import { api, isApiError } from '@/api/client';
import { DateTime } from '@/components/admin/format';
import { errorMessage } from '@/components/admin/states';
import { RoleBadge, StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdmin, useSetAdmin } from '@/hooks/use-admin';
import { ROLE_DESCRIPTIONS, type AdminProfile, type TotpSetup } from '@/lib/admin';
import { palette } from '@/theme/tokens';

const MIN_PASSWORD_LENGTH = 10;

function Panel({ title, description, icon, children }: { title: string; description?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-card border border-border bg-surface p-6">
      <div className="flex items-start gap-3">
        {icon}
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          {description ? <p className="text-sm text-text-muted">{description}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

function InlineError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-input bg-danger-soft px-3 py-2 text-sm text-danger">
      {message}
    </p>
  );
}

function codeError(error: unknown): string {
  if (isApiError(error) && error.code === 'TOTP_INVALID') return "That code didn't work. Check your authenticator app and try again.";
  return errorMessage(error);
}

// ─────────────────────────────── Profile ───────────────────────────────

export function ProfileCard() {
  const { admin } = useAdmin();
  if (!admin) return <Skeleton className="h-56 rounded-card" />;
  return (
    <Panel title="Profile">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
        <dt className="text-text-muted">Email</dt>
        <dd className="truncate font-medium">{admin.email}</dd>
        <dt className="text-text-muted">Role</dt>
        <dd className="flex flex-col items-start gap-1">
          <RoleBadge role={admin.role} />
          <span className="text-xs text-text-muted">{ROLE_DESCRIPTIONS[admin.role]}</span>
        </dd>
        <dt className="text-text-muted">Two-factor</dt>
        <dd>
          {admin.totpEnabled ? (
            <StatusBadge tone="success" dot>
              Enabled
            </StatusBadge>
          ) : (
            <StatusBadge tone="warning" dot>
              Not enabled
            </StatusBadge>
          )}
        </dd>
        <dt className="text-text-muted">Last sign-in</dt>
        <dd>
          <DateTime value={admin.lastLoginAt} />
        </dd>
        <dt className="text-text-muted">Admin since</dt>
        <dd>
          <DateTime value={admin.createdAt} mode="date" />
        </dd>
      </dl>
    </Panel>
  );
}

// ─────────────────────────────── Password ───────────────────────────────

export function ChangePasswordCard() {
  const setAdmin = useSetAdmin();
  const ids = { current: useId(), next: useId(), confirm: useId() };
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => api.post<AdminProfile>('/admin/me/password', { current, next }),
    onSuccess: (admin) => {
      setAdmin(admin);
      setCurrent('');
      setNext('');
      setConfirm('');
      toast.success('Password changed. Other sessions were signed out.');
    },
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLocalError(null);
    if (next.length < MIN_PASSWORD_LENGTH) return setLocalError(`The new password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
    if (next !== confirm) return setLocalError("The new passwords don't match.");
    if (next === current) return setLocalError('Pick a password different from the current one.');
    mutation.mutate();
  }

  const serverError = mutation.error
    ? isApiError(mutation.error) && mutation.error.code === 'INVALID_CREDENTIALS'
      ? 'Your current password is wrong.'
      : errorMessage(mutation.error)
    : null;

  return (
    <Panel
      title="Password"
      description={`At least ${MIN_PASSWORD_LENGTH} characters. Use a password manager.`}
      icon={
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-text">
          <KeyRound className="size-5" aria-hidden />
        </span>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {/* Hidden username helps password managers update the right entry. */}
        <input type="text" name="username" autoComplete="username" hidden readOnly />
        <div className="flex flex-col gap-2">
          <Label htmlFor={ids.current}>Current password</Label>
          <Input
            id={ids.current}
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            required
            className="h-10 rounded-input"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={ids.next}>New password</Label>
          <Input
            id={ids.next}
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={200}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            required
            className="h-10 rounded-input"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={ids.confirm}>Confirm new password</Label>
          <Input
            id={ids.confirm}
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            className="h-10 rounded-input"
          />
        </div>
        <InlineError message={localError ?? serverError} />
        <Button type="submit" className="h-10 self-start rounded-pill px-5" disabled={mutation.isPending || !current || !next || !confirm}>
          {mutation.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Change password
        </Button>
      </form>
    </Panel>
  );
}

// ─────────────────────────────── Sessions ───────────────────────────────

export function SessionsCard() {
  const mutation = useMutation({
    mutationFn: () => api.post<{ revoked: number }>('/admin/me/sessions/revoke-others'),
    onSuccess: ({ revoked }) => {
      toast.success(revoked ? `Signed out ${revoked} other session${revoked === 1 ? '' : 's'}.` : 'No other sessions were active.');
    },
  });

  return (
    <Panel
      title="Sessions"
      description="You stay signed in while you keep using the dashboard; an idle session ends after a few days. Changing your password signs out every other session."
      icon={
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-soft text-sky-text">
          <LogOut className="size-5" aria-hidden />
        </span>
      }
    >
      <div className="flex flex-col gap-4">
        <InlineError message={mutation.error ? errorMessage(mutation.error) : null} />
        <Button
          variant="outline"
          className="h-10 self-start rounded-pill px-5"
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Sign out other sessions
        </Button>
      </div>
    </Panel>
  );
}

// ─────────────────────────────── 2FA ───────────────────────────────

export function TwoFactorCard() {
  const { admin } = useAdmin();
  if (!admin) return <Skeleton className="h-56 rounded-card" />;
  return admin.totpEnabled ? <DisableTwoFactor /> : <EnableTwoFactor />;
}

function CodeField({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <Input
      id={id}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      maxLength={6}
      placeholder="123456"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      disabled={disabled}
      className="h-10 w-36 rounded-input text-center font-mono text-lg tracking-[0.3em]"
    />
  );
}

function EnableTwoFactor() {
  const setAdmin = useSetAdmin();
  const codeId = useId();
  const [setup, setSetup] = useState<TotpSetup | null>(null);
  const [qrImage, setQrImage] = useState<{ url: string; dataUrl: string } | null>(null);
  const qr = setup && qrImage?.url === setup.otpauthUrl ? qrImage.dataUrl : null;
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);

  const start = useMutation({
    mutationFn: () => api.post<TotpSetup>('/admin/me/totp/setup'),
    onSuccess: (data) => {
      setSetup(data);
      setCode('');
    },
  });

  const enable = useMutation({
    mutationFn: () => api.post<AdminProfile>('/admin/me/totp/enable', { code }),
    onSuccess: (admin) => {
      setAdmin(admin);
      setSetup(null);
      toast.success('Two-factor authentication is on.');
    },
    onError: () => setCode(''),
  });

  useEffect(() => {
    if (!setup) return;
    let cancelled = false;
    const url = setup.otpauthUrl;
    // QR must stay dark-on-light to scan reliably, in either theme.
    QRCode.toDataURL(url, {
      margin: 1,
      width: 208,
      errorCorrectionLevel: 'M',
      color: { dark: palette.dark.onLight, light: palette.dark.onDark },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrImage({ url, dataUrl });
      })
      .catch(() => {
        if (!cancelled) toast.error('Could not render the QR code — use the key below.');
      });
    return () => {
      cancelled = true;
    };
  }, [setup]);

  async function copySecret() {
    if (!setup) return;
    try {
      await navigator.clipboard.writeText(setup.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Copy failed — select the key and copy it manually.');
    }
  }

  const icon = (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sun-soft text-sun-text">
      <ShieldOff className="size-5" aria-hidden />
    </span>
  );

  if (!setup) {
    return (
      <Panel
        title="Two-factor authentication"
        description="Not enabled. Protect this account with a code from an authenticator app (1Password, Google Authenticator, Authy…)."
        icon={icon}
      >
        <InlineError message={start.error ? errorMessage(start.error) : null} />
        <Button className="h-10 self-start rounded-pill px-5" onClick={() => start.mutate()} disabled={start.isPending}>
          {start.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Set up 2FA
        </Button>
      </Panel>
    );
  }

  return (
    <Panel title="Set up two-factor authentication" description="1. Scan the QR code with your authenticator app." icon={icon}>
      <div className="flex flex-col items-start gap-4">
        <div className="flex size-52 shrink-0 items-center justify-center overflow-hidden rounded-input bg-on-dark p-1">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL, nothing to optimise
            <img src={qr} alt="QR code for your authenticator app" width={208} height={208} className="size-full" />
          ) : (
            <Skeleton className="size-full rounded-input" />
          )}
        </div>
        <div className="flex w-full min-w-0 flex-col gap-2">
          <p className="text-sm text-text-muted">Can&apos;t scan? Enter this key manually:</p>
          <div className="flex w-full items-center gap-2">
            <code className="min-w-0 flex-1 rounded-input bg-surface-alt px-3 py-2 font-mono text-sm break-all select-all">{setup.secret}</code>
            <Button variant="outline" size="icon" onClick={copySecret} aria-label="Copy key">
              {copied ? <Check /> : <Copy />}
            </Button>
          </div>
        </div>
      </div>

      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 6) enable.mutate();
        }}
      >
        <Label htmlFor={codeId}>2. Enter the 6-digit code from the app</Label>
        <div className="flex flex-wrap items-center gap-2">
          <CodeField id={codeId} value={code} onChange={setCode} disabled={enable.isPending} />
          <Button type="submit" className="h-10 rounded-pill px-5" disabled={enable.isPending || code.length !== 6}>
            {enable.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            Enable 2FA
          </Button>
          <Button type="button" variant="ghost" onClick={() => setSetup(null)} disabled={enable.isPending}>
            Cancel
          </Button>
        </div>
        <InlineError message={enable.error ? codeError(enable.error) : null} />
      </form>
    </Panel>
  );
}

function DisableTwoFactor() {
  const setAdmin = useSetAdmin();
  const codeId = useId();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');

  const disable = useMutation({
    mutationFn: () => api.post<AdminProfile>('/admin/me/totp/disable', { code }),
    onSuccess: (admin) => {
      setAdmin(admin);
      setOpen(false);
      setCode('');
      toast.success('Two-factor authentication is off.');
    },
    onError: () => setCode(''),
  });

  return (
    <Panel
      title="Two-factor authentication"
      description="Enabled. Each sign-in asks for a code from your authenticator app."
      icon={
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-text">
          <ShieldCheck className="size-5" aria-hidden />
        </span>
      }
    >
      {open ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === 6) disable.mutate();
          }}
        >
          <Label htmlFor={codeId}>Enter a current code to turn 2FA off</Label>
          <div className="flex flex-wrap items-center gap-2">
            <CodeField id={codeId} value={code} onChange={setCode} disabled={disable.isPending} />
            <Button type="submit" variant="destructive" className="h-10 rounded-pill px-5" disabled={disable.isPending || code.length !== 6}>
              {disable.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Disable 2FA
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setOpen(false);
                setCode('');
                disable.reset();
              }}
              disabled={disable.isPending}
            >
              Cancel
            </Button>
          </div>
          <InlineError message={disable.error ? codeError(disable.error) : null} />
        </form>
      ) : (
        <Button variant="outline" className="h-10 self-start rounded-pill px-5" onClick={() => setOpen(true)}>
          Disable 2FA
        </Button>
      )}
    </Panel>
  );
}
