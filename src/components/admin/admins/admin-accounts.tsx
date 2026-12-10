'use client';

import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, Power, PowerOff, ShieldCheck, ShieldOff } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  getAdminListAdminsQueryKey,
  getAdminListAuditLogsQueryKey,
  useAdminListAdmins,
  useAdminUpdateAdmin,
} from '@/api/generated/endpoints/admin-admins/admin-admins';
import type { AdminProfile, AdminRole, UpdateAdminRequest } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { DateTime } from '@/components/admin/format';
import { ErrorState } from '@/components/admin/states';
import { StatusBadge } from '@/components/admin/status-badge';
import { actionErrorMessage, Section, SimpleTable } from '@/components/admin/users/common';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdmin } from '@/hooks/use-admin';
import { ADMIN_ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS } from '@/lib/admin';
import { CreateAdminDialog } from './create-admin-dialog';

type Pending =
  | { kind: 'role'; admin: AdminProfile; role: AdminRole }
  | { kind: 'disable' | 'enable' | 'resetTotp'; admin: AdminProfile };

const ROLE_ITEMS = ADMIN_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));

function pendingCopy(p: Pending): { title: string; description: string; confirm: string; destructive: boolean; body: UpdateAdminRequest } {
  const who = p.admin.email;
  switch (p.kind) {
    case 'role':
      return {
        title: `Make ${who} ${ROLE_LABELS[p.role]}?`,
        description: `${ROLE_LABELS[p.role]}: ${ROLE_DESCRIPTIONS[p.role]} Takes effect on their next request.`,
        confirm: 'Change role',
        destructive: p.role === 'OWNER',
        body: { role: p.role },
      };
    case 'disable':
      return {
        title: `Disable ${who}?`,
        description: 'They are signed out and cannot sign in until re-enabled. Their audit history stays.',
        confirm: 'Disable admin',
        destructive: true,
        body: { disabled: true },
      };
    case 'enable':
      return {
        title: `Enable ${who}?`,
        description: 'They can sign in again with their existing password.',
        confirm: 'Enable admin',
        destructive: false,
        body: { disabled: false },
      };
    case 'resetTotp':
      return {
        title: `Reset 2FA for ${who}?`,
        description: 'Their authenticator is removed; they sign in with just the password and should set up 2FA again (e.g. after losing their phone).',
        confirm: 'Reset 2FA',
        destructive: true,
        body: { resetTotp: true },
      };
  }
}

export function AdminAccounts() {
  const { admin: me } = useAdmin();
  const queryClient = useQueryClient();
  const query = useAdminListAdmins();
  const update = useAdminUpdateAdmin();
  const [pending, setPending] = useState<Pending | null>(null);
  const copy = pending ? pendingCopy(pending) : null;
  const items = query.data?.items ?? [];

  return (
    <Section
      title="Admin accounts"
      count={query.data ? items.length : undefined}
      description="Who can sign in to this dashboard and what they can do. You can't demote or disable yourself."
      actions={<CreateAdminDialog />}
      flush
    >
      {query.isPending ? (
        <div className="flex flex-col gap-2 border-t border-border p-5">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-input" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} action={<Button variant="outline" onClick={() => query.refetch()}>Try again</Button>} />
      ) : (
        <SimpleTable
          rows={items}
          getKey={(a) => a.id}
          empty="No admins."
          columns={[
            {
              header: 'Email',
              cell: (a) => (
                <span className="flex items-center gap-2">
                  <span className={a.disabled ? 'text-text-muted line-through' : 'font-medium'}>{a.email}</span>
                  {a.id === me?.id ? <StatusBadge tone="primary">You</StatusBadge> : null}
                </span>
              ),
            },
            {
              header: 'Role',
              cell: (a) => (
                <Select
                  items={ROLE_ITEMS}
                  value={a.role}
                  disabled={a.id === me?.id || a.disabled}
                  onValueChange={(v) => {
                    if (typeof v === 'string' && v !== a.role) setPending({ kind: 'role', admin: a, role: v as AdminRole });
                  }}
                >
                  <SelectTrigger size="sm" className="w-32" aria-label={`Role of ${a.email}`}>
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
              ),
            },
            {
              header: '2FA',
              cell: (a) =>
                a.totpEnabled ? (
                  <StatusBadge tone="success">
                    <ShieldCheck className="size-3" aria-hidden />
                    On
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="warning">
                    <ShieldOff className="size-3" aria-hidden />
                    Off
                  </StatusBadge>
                ),
            },
            { header: 'Last sign-in', cell: (a) => <DateTime value={a.lastLoginAt} /> },
            { header: 'Created', cell: (a) => <DateTime value={a.createdAt} mode="date" /> },
            {
              header: 'Status',
              cell: (a) =>
                a.disabled ? <StatusBadge>Disabled</StatusBadge> : <StatusBadge tone="success" dot>Active</StatusBadge>,
            },
            {
              header: <span className="sr-only">Actions</span>,
              align: 'right',
              cell: (a) =>
                a.id === me?.id ? null : (
                  <span className="flex justify-end gap-1.5">
                    {a.totpEnabled ? (
                      <Button size="sm" variant="ghost" onClick={() => setPending({ kind: 'resetTotp', admin: a })}>
                        <KeyRound aria-hidden />
                        Reset 2FA
                      </Button>
                    ) : null}
                    {a.disabled ? (
                      <Button size="sm" variant="outline" onClick={() => setPending({ kind: 'enable', admin: a })}>
                        <Power aria-hidden />
                        Enable
                      </Button>
                    ) : (
                      <Button size="sm" variant="destructive" onClick={() => setPending({ kind: 'disable', admin: a })}>
                        <PowerOff aria-hidden />
                        Disable
                      </Button>
                    )}
                  </span>
                ),
            },
          ]}
        />
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={copy?.title ?? ''}
        description={copy?.description}
        confirmLabel={copy?.confirm}
        destructive={copy?.destructive ?? true}
        onConfirm={async () => {
          if (!pending || !copy) return;
          try {
            await update.mutateAsync({ adminId: pending.admin.id, data: copy.body });
            void queryClient.invalidateQueries({ queryKey: getAdminListAdminsQueryKey() });
            void queryClient.invalidateQueries({ queryKey: getAdminListAuditLogsQueryKey() });
            toast.success(
              pending.kind === 'role'
                ? `${pending.admin.email} is now ${ROLE_LABELS[pending.role]}`
                : pending.kind === 'resetTotp'
                  ? '2FA reset'
                  : pending.kind === 'disable'
                    ? 'Admin disabled'
                    : 'Admin enabled',
            );
          } catch (err) {
            const message = actionErrorMessage(err, { FORBIDDEN_ROLE: "You can't demote or disable yourself." });
            toast.error(message);
            throw new Error(message);
          }
        }}
      />
    </Section>
  );
}
