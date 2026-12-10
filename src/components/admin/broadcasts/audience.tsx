'use client';

import { useId } from 'react';

import type { AdminBroadcastAudience, AdminBroadcastAudienceLocale, AdminBroadcastAudiencePlatform } from '@/api/generated/model';
import { StatusBadge } from '@/components/admin/status-badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ANY, LOCALE_LABELS, OptionSelect, PLATFORM_LABELS } from '@/components/admin/purchases/shared';

/** Compact chips describing who gets a broadcast. */
export function AudienceSummary({ audience }: { audience: AdminBroadcastAudience }) {
  const parts: string[] = [];
  if (audience.locale) parts.push(LOCALE_LABELS[audience.locale] ?? audience.locale);
  if (audience.platform) parts.push(PLATFORM_LABELS[audience.platform] ?? audience.platform);
  if (audience.premium === true) parts.push('Premium');
  if (audience.premium === false) parts.push('Non-premium');
  if (audience.inactiveDays) parts.push(`Inactive ≥ ${audience.inactiveDays}d`);
  if (parts.length === 0) return <StatusBadge tone="primary">Everyone</StatusBadge>;
  return (
    <span className="flex flex-wrap gap-1">
      {parts.map((p) => (
        <StatusBadge key={p} tone="neutral">
          {p}
        </StatusBadge>
      ))}
    </span>
  );
}

export type AudienceDraft = {
  locale: AdminBroadcastAudienceLocale | typeof ANY;
  platform: AdminBroadcastAudiencePlatform | typeof ANY;
  premium: 'true' | 'false' | typeof ANY;
  inactiveDays: string;
};

export const EMPTY_AUDIENCE: AudienceDraft = { locale: ANY, platform: ANY, premium: ANY, inactiveDays: '' };

/** API audience → draft (editing an existing broadcast). */
export function fromAudience(a: AdminBroadcastAudience): AudienceDraft {
  return {
    locale: a.locale ?? ANY,
    platform: a.platform ?? ANY,
    premium: a.premium === undefined ? ANY : a.premium ? 'true' : 'false',
    inactiveDays: a.inactiveDays ? String(a.inactiveDays) : '',
  };
}

/** Draft → API audience, or an error message when `inactiveDays` is invalid. */
export function toAudience(draft: AudienceDraft): { audience: AdminBroadcastAudience; error: string | null } {
  const audience: AdminBroadcastAudience = {};
  if (draft.locale !== ANY) audience.locale = draft.locale;
  if (draft.platform !== ANY) audience.platform = draft.platform;
  if (draft.premium !== ANY) audience.premium = draft.premium === 'true';
  if (draft.inactiveDays.trim() !== '') {
    const days = Number(draft.inactiveDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) return { audience, error: 'Inactive days must be a whole number between 1 and 365.' };
    audience.inactiveDays = days;
  }
  return { audience, error: null };
}

const LOCALE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'bs', label: 'Bosnian' },
] satisfies { value: AdminBroadcastAudienceLocale; label: string }[];

const PLATFORM_OPTIONS = [
  { value: 'IOS', label: 'iOS' },
  { value: 'ANDROID', label: 'Android' },
] satisfies { value: AdminBroadcastAudiencePlatform; label: string }[];

const PREMIUM_OPTIONS = [
  { value: 'true', label: 'Premium only' },
  { value: 'false', label: 'Non-premium only' },
] satisfies { value: 'true' | 'false'; label: string }[];

export function AudienceFields({ value, onChange, disabled }: { value: AudienceDraft; onChange: (next: AudienceDraft) => void; disabled?: boolean }) {
  const ids = { locale: useId(), platform: useId(), premium: useId(), inactive: useId() };
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.locale}>Language</Label>
        <OptionSelect
          id={ids.locale}
          ariaLabel="Language"
          anyLabel="Any language"
          value={value.locale}
          options={LOCALE_OPTIONS}
          onChange={(locale) => onChange({ ...value, locale })}
          disabled={disabled}
          className="w-full"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.platform}>Platform</Label>
        <OptionSelect
          id={ids.platform}
          ariaLabel="Platform"
          anyLabel="Any platform"
          value={value.platform}
          options={PLATFORM_OPTIONS}
          onChange={(platform) => onChange({ ...value, platform })}
          disabled={disabled}
          className="w-full"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.premium}>Premium</Label>
        <OptionSelect
          id={ids.premium}
          ariaLabel="Premium"
          anyLabel="Everyone"
          value={value.premium}
          options={PREMIUM_OPTIONS}
          onChange={(premium) => onChange({ ...value, premium })}
          disabled={disabled}
          className="w-full"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.inactive}>
          Inactive for at least <span className="font-normal text-text-muted">(days, optional)</span>
        </Label>
        <Input
          id={ids.inactive}
          type="number"
          inputMode="numeric"
          min={1}
          max={365}
          step={1}
          value={value.inactiveDays}
          onChange={(e) => onChange({ ...value, inactiveDays: e.target.value })}
          placeholder="e.g. 7"
          disabled={disabled}
        />
      </div>
    </div>
  );
}
