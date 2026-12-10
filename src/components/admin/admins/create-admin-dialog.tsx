'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Dices, UserPlus } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';

import {
  getAdminListAdminsQueryKey,
  getAdminListAuditLogsQueryKey,
  useAdminCreateAdmin,
} from '@/api/generated/endpoints/admin-admins/admin-admins';
import type { AdminRole } from '@/api/generated/model';
import { Field, FormDialog } from '@/components/admin/users/form-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ADMIN_ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS } from '@/lib/admin';

const MIN_PASSWORD = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ROLE_ITEMS = ADMIN_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));
// No look-alike characters (0/O, 1/l/I) — the password is read out / typed by a person.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789-_!';

function generatePassword(length = 18): string {
  const bytes = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export function CreateAdminDialog() {
  const ids = useId();
  const queryClient = useQueryClient();
  const mutation = useAdminCreateAdmin();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('SUPPORT');
  const [password, setPassword] = useState('');
  const [copied, setCopied] = useState(false);

  const validEmail = EMAIL.test(email.trim());
  const validPassword = password.length >= MIN_PASSWORD && password.length <= 200;

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Could not copy — select the password and copy it manually.');
    }
  }

  return (
    <FormDialog
      trigger={
        <Button>
          <UserPlus aria-hidden />
          New admin
        </Button>
      }
      title="Create admin account"
      description="Share the temporary password over a safe channel. They should change it and turn on 2FA in Account & security after the first sign-in."
      submitLabel="Create admin"
      canSubmit={validEmail && validPassword}
      errorOverrides={{
        ALREADY_MEMBER: 'An admin with this email already exists.',
        ALREADY_EXISTS: 'An admin with this email already exists.',
      }}
      onClosed={() => {
        setEmail('');
        setRole('SUPPORT');
        setPassword('');
        setCopied(false);
      }}
      onSubmit={async () => {
        const created = await mutation.mutateAsync({ data: { email: email.trim().toLowerCase(), role, password } });
        void queryClient.invalidateQueries({ queryKey: getAdminListAdminsQueryKey() });
        void queryClient.invalidateQueries({ queryKey: getAdminListAuditLogsQueryKey() });
        toast.success(`Admin ${created.email} created`, { description: `Role: ${ROLE_LABELS[created.role]}` });
      }}
    >
      <Field label="Email" htmlFor={`${ids}-email`}>
        <Input
          id={`${ids}-email`}
          type="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@example.com"
          aria-invalid={email.length > 0 && !validEmail ? true : undefined}
          autoFocus
        />
      </Field>
      <Field label="Role" htmlFor={`${ids}-role`} hint={ROLE_DESCRIPTIONS[role]}>
        <Select items={ROLE_ITEMS} value={role} onValueChange={(v) => typeof v === 'string' && setRole(v as AdminRole)}>
          <SelectTrigger id={`${ids}-role`} className="h-9 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ROLE_ITEMS.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field
        label="Temporary password"
        htmlFor={`${ids}-password`}
        hint={password.length > 0 && !validPassword ? `At least ${MIN_PASSWORD} characters.` : `Min. ${MIN_PASSWORD} characters.`}
      >
        <div className="flex gap-2">
          <Input
            id={`${ids}-password`}
            autoComplete="new-password"
            spellCheck={false}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="font-mono"
            maxLength={200}
          />
          <Button type="button" variant="outline" size="icon" aria-label="Generate password" title="Generate" onClick={() => setPassword(generatePassword())}>
            <Dices aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Copy password"
            title="Copy"
            disabled={!password}
            onClick={copyPassword}
          >
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          </Button>
        </div>
      </Field>
    </FormDialog>
  );
}
