'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CalendarRange, Gift, Sparkles, Trash2, Trophy } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';

import { isApiError } from '@/api/client';
import { useAdminListPacks } from '@/api/generated/endpoints/admin-content/admin-content';
import {
  getAdminGetGroupQueryKey,
  getAdminListGroupsQueryKey,
  useAdminDeleteGroup,
  useAdminGenerateGroupAwards,
  useAdminGenerateGroupRecap,
  useAdminGenerateGroupYearRecap,
  useAdminGrantGroupPack,
} from '@/api/generated/endpoints/admin-groups/admin-groups';
import type { AdminGroupDetail } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { RoleGate } from '@/components/admin/role-gate';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdmin } from '@/hooks/use-admin';
import { actionErrorMessage, rethrowReadable } from '@/components/admin/users/common';
import { Field, FormDialog } from '@/components/admin/users/form-dialog';

function useRefreshGroup(groupId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: getAdminGetGroupQueryKey(groupId) });
    void queryClient.invalidateQueries({ queryKey: getAdminListGroupsQueryKey() });
  };
}

export function GroupActions({ detail }: { detail: AdminGroupDetail }) {
  if (detail.group.status === 'deleted') {
    return <p className="text-sm text-text-muted">The group is deleted — no actions available.</p>;
  }
  return (
    <>
      <GrantPackDialog detail={detail} />
      <RoleGate roles={['ADMIN']}>
        <GenerateRecapAction groupId={detail.group.id} name={detail.group.name} />
        <GenerateAwardsAction groupId={detail.group.id} name={detail.group.name} />
        <GenerateYearRecapAction groupId={detail.group.id} name={detail.group.name} />
      </RoleGate>
      <DeleteGroupAction groupId={detail.group.id} name={detail.group.name} memberCount={detail.group.memberCount} />
    </>
  );
}

// ───────────────────────────── Grant pack ─────────────────────────────

function GrantPackDialog({ detail }: { detail: AdminGroupDetail }) {
  const ids = useId();
  const { can } = useAdmin();
  // The pack catalog endpoint is ADMIN/CONTENT only; SUPPORT types the slug instead.
  const canListPacks = can(['ADMIN', 'CONTENT']);
  const [open, setOpen] = useState(false);
  const [slug, setSlug] = useState('');
  const refresh = useRefreshGroup(detail.group.id);
  const mutation = useAdminGrantGroupPack();
  const packs = useAdminListPacks(
    { pageSize: 200, active: 'true', sort: 'order' },
    { query: { enabled: open && canListPacks, staleTime: 60_000 } },
  );

  const playing = new Set(detail.packs.filter((p) => p.remainingQuestions > 0).map((p) => p.pack.slug));
  const options = (packs.data?.items ?? [])
    .filter((p) => !p.isSystem)
    .map((p) => ({
      value: p.slug,
      label: `${p.emoji ? `${p.emoji} ` : ''}${p.name.en}${p.ageRating === 'AGE_18' ? ' · 18+' : ''}${playing.has(p.slug) ? ' · playing' : ''}`,
      disabled: playing.has(p.slug) || (p.ageRating === 'AGE_18' && !detail.group.allowAdult),
    }));
  const trimmed = slug.trim();

  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="outline">
          <Gift aria-hidden />
          Grant pack
        </Button>
      }
      title="Grant a pack for free"
      description={
        <>
          The pack is unlocked for <strong className="text-text">{detail.group.name}</strong> as a free gift (recorded as FREE,
          received by the group admin) and its first question appears right away. Saved in the audit log.
        </>
      }
      submitLabel="Grant pack"
      canSubmit={trimmed.length > 0}
      onClosed={() => setSlug('')}
      onSubmit={async () => {
        const result = await mutation.mutateAsync({ groupId: detail.group.id, data: { packSlug: trimmed } });
        refresh();
        toast.success(`Pack “${result.packSlug}” granted`, {
          description: result.firstQuestionId ? 'The first question is live in the group.' : undefined,
        });
      }}
      errorOverrides={{ NOT_FOUND: 'No such pack (or it is inactive / a system pack), or the group was deleted.' }}
    >
      {canListPacks ? (
        <Field label="Pack" htmlFor={`${ids}-pack`} hint={detail.group.allowAdult ? undefined : '18+ packs are off in this group.'}>
          {packs.isPending ? (
            <Skeleton className="h-9 w-full rounded-input" />
          ) : packs.isError ? (
            <p className="text-sm text-danger">{actionErrorMessage(packs.error)}</p>
          ) : (
            <Select items={options} value={trimmed || null} onValueChange={(v) => setSlug(typeof v === 'string' ? v : '')}>
              <SelectTrigger id={`${ids}-pack`} className="h-9 w-full">
                <SelectValue placeholder="Choose a pack…" />
              </SelectTrigger>
              <SelectContent>
                {options.map((o) => (
                  <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
      ) : (
        <Field label="Pack slug" htmlFor={`${ids}-slug`} hint="The pack's slug, e.g. the one shown in a group's pack list.">
          <Input
            id={`${ids}-slug`}
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            maxLength={64}
            placeholder="e.g. spicy"
            autoComplete="off"
            autoFocus
          />
        </Field>
      )}
    </FormDialog>
  );
}

// ───────────────────────────── Recap ─────────────────────────────

function GenerateRecapAction({ groupId, name }: { groupId: string; name: string }) {
  const mutation = useAdminGenerateGroupRecap();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline">
          <Sparkles aria-hidden />
          Generate recap now
        </Button>
      }
      title={`Generate a recap for “${name}”?`}
      description="Builds the monthly recap from the last 30 days (including today, group time) right away and sends the “recap ready” push to every member. Running it again the same day recomputes the same recap. Saved in the audit log."
      confirmLabel="Generate recap"
      destructive={false}
      onConfirm={async () => {
        try {
          const result = await mutation.mutateAsync({ groupId });
          toast.success('Recap generated', {
            description: `${result.periodStart} → ${result.periodEnd} (exclusive) · push sent to ${result.pushedTo} member${result.pushedTo === 1 ? '' : 's'}`,
          });
        } catch (err) {
          const message =
            isApiError(err) && err.code === 'INVALID_STATE'
              ? 'Nothing to recap: no answered questions in the last 30 days.'
              : actionErrorMessage(err);
          toast.error(message);
          rethrowReadable(err);
        }
      }}
    />
  );
}

// ───────────────────────────── Weekly awards ─────────────────────────────

function GenerateAwardsAction({ groupId, name }: { groupId: string; name: string }) {
  const mutation = useAdminGenerateGroupAwards();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline">
          <Trophy aria-hidden />
          Generate weekly awards
        </Button>
      }
      title={`Generate weekly awards for “${name}”?`}
      description="Builds the awards for the current week so far (Monday–Sunday, group time) right away — one answered question is enough — and sends the “weekly awards are in” push to every member. Running it again the same week recomputes the same awards. Saved in the audit log."
      confirmLabel="Generate awards"
      destructive={false}
      onConfirm={async () => {
        try {
          const result = await mutation.mutateAsync({ groupId });
          toast.success('Weekly awards generated', {
            description: `Week ${result.weekStart} → ${result.weekEnd} · push sent to ${result.pushedTo} member${result.pushedTo === 1 ? '' : 's'}`,
          });
        } catch (err) {
          const message =
            isApiError(err) && err.code === 'INVALID_STATE'
              ? 'Nothing to award: no answered questions this week.'
              : actionErrorMessage(err);
          toast.error(message);
          rethrowReadable(err);
        }
      }}
    />
  );
}

// ───────────────────────────── Year recap ─────────────────────────────

const MIN_RECAP_YEAR = 2020;

function GenerateYearRecapAction({ groupId, name }: { groupId: string; name: string }) {
  const ids = useId();
  const currentYear = new Date().getUTCFullYear();
  const [year, setYear] = useState(String(currentYear));
  const [notify, setNotify] = useState(false);
  const mutation = useAdminGenerateGroupYearRecap();
  const parsed = Number(year);
  const validYear = Number.isInteger(parsed) && parsed >= MIN_RECAP_YEAR && parsed <= currentYear;

  return (
    <FormDialog
      trigger={
        <Button variant="outline">
          <CalendarRange aria-hidden />
          Generate year recap
        </Button>
      }
      title={`Generate the year recap for “${name}”`}
      description="Builds the year in review (1 Jan – 31 Dec, group time) from the closed questions of that year right away — one question with votes is enough. Running it again recomputes the same recap in place. Saved in the audit log."
      submitLabel="Generate year recap"
      canSubmit={validYear}
      onClosed={() => {
        setYear(String(currentYear));
        setNotify(false);
      }}
      errorOverrides={{ INVALID_STATE: `Nothing to recap: no closed questions with votes in ${year}.` }}
      onSubmit={async () => {
        const result = await mutation.mutateAsync({ groupId, data: { year: parsed, notify } });
        toast.success(`Year recap ${result.year} generated`, {
          description: `Recap ${result.recapId.slice(0, 8)} · ${
            notify ? `push sent to ${result.pushedTo} member${result.pushedTo === 1 ? '' : 's'}` : 'no push sent'
          }`,
        });
      }}
    >
      <Field label="Year" htmlFor={`${ids}-year`} hint={`${MIN_RECAP_YEAR}–${currentYear}.`}>
        <Input
          id={`${ids}-year`}
          type="number"
          min={MIN_RECAP_YEAR}
          max={currentYear}
          step={1}
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="w-32"
        />
      </Field>
      <label htmlFor={`${ids}-notify`} className="flex items-center gap-2 text-sm">
        <Checkbox id={`${ids}-notify`} checked={notify} onCheckedChange={(checked) => setNotify(Boolean(checked))} />
        Send the “year recap” push to every member
      </label>
    </FormDialog>
  );
}

// ───────────────────────────── Delete ─────────────────────────────

function DeleteGroupAction({ groupId, name, memberCount }: { groupId: string; name: string; memberCount: number }) {
  const refresh = useRefreshGroup(groupId);
  const mutation = useAdminDeleteGroup();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="destructive">
          <Trash2 aria-hidden />
          Delete group
        </Button>
      }
      title={`Delete “${name}”?`}
      description={`The group disappears for all ${memberCount} members (same as the admin deleting it in the app). Questions, chat and purchases stay in the database for support. Saved in the audit log.`}
      confirmLabel="Delete group"
      onConfirm={async () => {
        try {
          await mutation.mutateAsync({ groupId });
          refresh();
          toast.success('Group deleted');
        } catch (err) {
          toast.error(actionErrorMessage(err));
          rethrowReadable(err);
        }
      }}
    />
  );
}
