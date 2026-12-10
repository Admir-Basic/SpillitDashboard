'use client';

import { ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Label } from '@/components/ui/label';
import { useSetAdmin } from '@/hooks/use-admin';
import type { AdminSessionResponse } from '@/lib/admin';
import { safeNextPath } from '@/lib/session';

type Step = 'credentials' | 'totp';
type ErrorBody = { statusCode?: number; code?: string; message?: string | string[] };

function friendlyError(status: number, body: ErrorBody | null): string {
  switch (body?.code) {
    case 'INVALID_CREDENTIALS':
      return 'Wrong email or password.';
    case 'TOTP_INVALID':
      return "That code didn't work. Check your authenticator app and try again.";
    case 'RATE_LIMITED':
      return 'Too many attempts. Wait a minute and try again.';
    case 'BACKEND_UNAVAILABLE':
      return "Can't reach the Spillit API right now. Try again in a moment.";
    case 'UNAUTHORIZED':
      return 'This admin account is disabled.';
  }
  if (status === 429) return 'Too many attempts. Wait a minute and try again.';
  if (status === 400) return 'Enter a valid email and password.';
  if (status >= 500) return 'Something went wrong on our side. Try again in a moment.';
  return typeof body?.message === 'string' ? body.message : 'Sign-in failed. Try again.';
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAdmin = useSetAdmin();
  const next = safeNextPath(searchParams.get('next'));

  const [step, setStep] = useState<Step>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const submitting = useRef(false);

  async function signIn(totp?: string) {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email, password, ...(totp ? { totp } : {}) }),
      });
      const body = (await response.json().catch(() => null)) as (AdminSessionResponse & ErrorBody) | null;

      if (response.ok && body?.admin) {
        setDone(true);
        setAdmin(body.admin);
        router.replace(next);
        return;
      }

      if (body?.code === 'TOTP_REQUIRED') {
        setStep('totp');
        setCode('');
        return;
      }
      if (body?.code === 'TOTP_INVALID') setCode('');
      if (body?.code === 'INVALID_CREDENTIALS' && step === 'totp') setStep('credentials');
      setError(friendlyError(response.status, body));
    } catch {
      setError('Network error. Check your connection and try again.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  function onCredentialsSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void signIn();
  }

  function onTotpSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (code.length === 6) void signIn(code);
  }

  const busy = pending || done;

  if (step === 'totp') {
    return (
      <form onSubmit={onTotpSubmit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-1.5">
          <span className="mb-1 flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary-text">
            <ShieldCheck className="size-5" aria-hidden />
          </span>
          <h1 className="font-display text-2xl font-extrabold">Two-factor code</h1>
          <p className="text-sm text-text-muted">
            Enter the 6-digit code from your authenticator app for <span className="text-text">{email}</span>.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="totp" className="sr-only">
            Authenticator code
          </Label>
          <InputOTP
            id="totp"
            maxLength={6}
            value={code}
            onChange={(value) => {
              setCode(value.replace(/\D/g, ''));
              setError(null);
            }}
            onComplete={(value: string) => void signIn(value)}
            pattern="^[0-9]*$"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            disabled={busy}
            aria-invalid={Boolean(error)}
            containerClassName="justify-center"
          >
            <InputOTPGroup>
              {Array.from({ length: 6 }, (_, i) => (
                <InputOTPSlot key={i} index={i} className="size-11 text-lg font-semibold first:rounded-l-input last:rounded-r-input" />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </div>

        {error ? <FormError message={error} /> : null}

        <Button type="submit" size="lg" className="h-10 rounded-pill" disabled={busy || code.length !== 6}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {done ? 'Signing in…' : 'Verify'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="self-center"
          disabled={busy}
          onClick={() => {
            setStep('credentials');
            setCode('');
            setError(null);
          }}
        >
          <ArrowLeft aria-hidden />
          Use a different account
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={onCredentialsSubmit} className="flex flex-col gap-4">
      <div className="mb-1 flex flex-col gap-1">
        <h1 className="font-display text-2xl font-extrabold">Sign in</h1>
        <p className="text-sm text-text-muted">Use your Spillit admin account.</p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={busy}
          className="h-10 rounded-input"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={busy}
          className="h-10 rounded-input"
        />
      </div>

      {error ? <FormError message={error} /> : null}

      <Button type="submit" size="lg" className="mt-2 h-10 rounded-pill" disabled={busy || !email || !password}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {done ? 'Signing in…' : busy ? 'Checking…' : 'Sign in'}
      </Button>
    </form>
  );
}

function FormError({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-input bg-danger-soft px-3 py-2 text-sm text-danger">
      {message}
    </p>
  );
}
