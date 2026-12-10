/** Shape-driven form helpers for AppConfig sections: the default value's shape decides the input. */

export type FieldKind = 'number' | 'boolean' | 'string' | 'stringList' | 'json';

export type FieldDraft = string | boolean;

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function kindOf(sample: unknown): FieldKind {
  if (typeof sample === 'number') return 'number';
  if (typeof sample === 'boolean') return 'boolean';
  if (typeof sample === 'string') return 'string';
  if (Array.isArray(sample) && sample.every((v) => typeof v === 'string')) return 'stringList';
  return 'json';
}

export function toDraft(kind: FieldKind, value: unknown): FieldDraft {
  switch (kind) {
    case 'boolean':
      return Boolean(value);
    case 'number':
      return value === undefined || value === null ? '' : String(value);
    case 'string':
      return typeof value === 'string' ? value : '';
    case 'stringList':
      return Array.isArray(value) ? value.join(', ') : '';
    case 'json':
      return JSON.stringify(value ?? null, null, 2);
  }
}

export type Parsed = { ok: true; value: unknown } | { ok: false; error: string };

export function parseDraft(kind: FieldKind, draft: FieldDraft): Parsed {
  switch (kind) {
    case 'boolean':
      return { ok: true, value: Boolean(draft) };
    case 'number': {
      const text = String(draft).trim();
      const n = Number(text.replace(',', '.'));
      if (text === '' || !Number.isFinite(n)) return { ok: false, error: 'Enter a number' };
      return { ok: true, value: n };
    }
    case 'string':
      return { ok: true, value: String(draft) };
    case 'stringList':
      return {
        ok: true,
        value: String(draft)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
    case 'json':
      try {
        return { ok: true, value: JSON.parse(String(draft)) as unknown };
      } catch (err) {
        return { ok: false, error: `Invalid JSON: ${err instanceof Error ? err.message : 'parse error'}` };
      }
  }
}

export function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** `answerCoinMultiplier` → `Answer coin multiplier`, `streak7` → `Streak 7`. */
export function humanize(key: string): string {
  const words = key
    .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Short inline rendering of a value (default / override columns). */
export function preview(value: unknown): string {
  if (value === undefined) return '—';
  if (typeof value === 'string') return value === '' ? '""' : value;
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return String(value);
  if (Array.isArray(value) && value.every((v) => typeof v === 'string')) return value.join(', ') || '[]';
  const json = JSON.stringify(value);
  return json.length > 60 ? `${json.slice(0, 57)}…` : json;
}

export const SECTION_INFO: Record<string, { title: string; description: string }> = {
  minAppVersion: {
    title: 'Minimum app version',
    description: 'Force update: apps below these versions must update before they can be used.',
  },
  languages: { title: 'Languages', description: 'Locales the apps offer.' },
  rewards: {
    title: 'Coin rewards',
    description: 'Coins earned for answers, streaks, rewarded ads, referrals, predicted outcomes and photo challenge wins (and their caps).',
  },
  prices: { title: 'Prices (coins)', description: 'What coin purchases inside the app cost.' },
  limits: {
    title: 'Limits',
    description:
      'Group sizes, text lengths, cooldowns, reminder timing, the free daily pack size, quick game caps, and the weekly awards / photo challenge schedule.',
  },
  premium: { title: 'Premium', description: 'Perks of premium profiles and groups.' },
  store: {
    title: 'Store',
    description: 'Coin packs and premium product ids shown in the coin shop (must exist in RevenueCat / the stores).',
  },
  ads: { title: 'Ads', description: 'Interstitial ads on/off and frequency.' },
  features: { title: 'Feature flags', description: 'Turn app features on or off remotely.' },
};

/** Optional nicer label / hint for single keys (`section.key`); everything else falls back to `humanize(key)`. */
export type FieldInfo = {
  label?: string;
  hint?: string;
  /** Number fields: bounds and whole-number check, enforced before saving (the backend validates too). */
  min?: number;
  max?: number;
  integer?: boolean;
};

/** Range / whole-number error for a parsed number field, or null when it is fine. */
export function numberIssue(info: FieldInfo | undefined, value: unknown): string | null {
  if (!info || typeof value !== 'number') return null;
  if (info.integer && !Number.isInteger(value)) return 'Enter a whole number';
  const { min, max } = info;
  if (min !== undefined && max !== undefined && (value < min || value > max)) return `Enter a value between ${min} and ${max}`;
  if (min !== undefined && value < min) return `Enter ${min} or more`;
  if (max !== undefined && value > max) return `Enter ${max} or less`;
  return null;
}

export const FIELD_INFO: Record<string, FieldInfo> = {
  'limits.quickCoinAnswersPerDay': {
    label: 'Quick game coin answers per day',
    hint: 'Quick game answers per user per local day that still earn +1 coin; answers over the cap earn nothing.',
  },
  'rewards.predictionHit': {
    label: 'Predicted outcome',
    hint: 'Coins for each correctly predicted winning option, paid when the question closes.',
    min: 0,
    integer: true,
  },
  'rewards.photoWin': {
    label: 'Photo challenge win',
    hint: 'Coins for the winner of the weekly photo challenge.',
    min: 0,
    integer: true,
  },
  'limits.quickMaxGuests': {
    label: 'Quick game guests (max)',
    hint: 'Web guests (no install, join by QR / link) allowed in one quick game.',
    min: 0,
    integer: true,
  },
  'limits.weeklyAwardsHour': {
    label: 'Weekly awards hour',
    hint: 'Hour of the day (0–23, group time) on Sunday from which a group gets its weekly awards.',
    min: 0,
    max: 23,
    integer: true,
  },
  'limits.photoChallengeWeekday': {
    label: 'Photo challenge weekday',
    hint: 'ISO weekday the weekly photo challenge arrives on: 1 = Monday … 7 = Sunday.',
    min: 1,
    max: 7,
    integer: true,
  },
  'limits.photoRetentionDays': {
    label: 'Photo retention (days)',
    hint: 'Photo challenge images are deleted this many days after the challenge closes.',
    min: 1,
    integer: true,
  },
  'features.predictions': {
    label: 'Predict the outcome',
    hint: 'Members can guess the winning option together with their vote and earn coins for a hit.',
  },
  'features.weeklyAwards': {
    label: 'Weekly awards',
    hint: 'Sunday awards per group (star of the week, oracle, …) with a push and an awards screen.',
  },
  'features.memberCard': {
    label: 'Member card',
    hint: "A member's profile inside a group: stats, most picked for, titles.",
  },
  'features.groupTone': {
    label: 'Group tone',
    hint: 'Group admins choose mild / normal / spicy for the free daily pool. Off = every group gets all tones, unweighted (as before).',
  },
  'features.hotSeat': {
    label: 'Hot seat',
    hint: 'Quick game mode where every question is about one chosen member.',
  },
  'features.quickGuests': {
    label: 'Quick game guests',
    hint: 'Guests can join a quick game in the browser (QR / link) without installing the app.',
  },
  'features.photoChallenge': {
    label: 'Photo challenge',
    hint: 'Weekly photo prompt per group: one photo per member, one vote, coins for the winner.',
  },
  'features.quickGame': {
    label: 'Quick game',
    hint: 'Shows the quick game (live rounds from Party packs) in the app.',
  },
};
