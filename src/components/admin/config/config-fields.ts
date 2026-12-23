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
      'Group sizes, text lengths (incl. written answers), cooldowns, reminder timing, the free daily pack size, quick game caps, AI question batches, and the weekly awards / photo challenge schedule.',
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
  'prices.aiQuestions': {
    label: 'AI questions (per batch)',
    hint: 'Coins a group admin pays for one confirmed batch of AI-written questions about the group. Premium groups get the first batch each week free; failed batches cost nothing.',
    min: 0,
    integer: true,
  },
  'limits.writeAnswerMaxLength': {
    label: 'Written answer max length',
    hint: 'Maximum characters of an answer to a written-answer (WRITE) question.',
    min: 20,
    max: 300,
    integer: true,
  },
  'limits.aiQuestionsPerBatch': {
    label: 'AI questions per batch',
    hint: 'How many questions the AI writes in one batch (the admin can drop some before confirming).',
    min: 3,
    max: 10,
    integer: true,
  },
  'limits.aiGenerationsPerWeek': {
    label: 'AI batches per group per week',
    hint: 'Successful AI batches a group can generate in any 7 days. 0 = AI questions effectively off.',
    min: 0,
    max: 14,
    integer: true,
  },
  'features.writeAnswers': {
    label: 'Written answers',
    hint: 'WRITE questions (everyone types a short answer). Off = the daily dispatcher stops picking them; already open ones keep working.',
  },
  'features.aiQuestions': {
    label: 'AI questions about your group',
    hint: 'Group admins can generate questions about their group with AI. Needs ANTHROPIC_API_KEY on the server — without it the app always gets false, whatever is set here.',
  },
  'features.yearRecap': {
    label: 'Year in review',
    hint: 'Yearly recap on 1 January (stories + share image) for groups with enough closed questions.',
  },
  'features.tvScreen': {
    label: 'TV screen',
    hint: 'Hosts can show a quick game on a TV / big screen (web page with QR for guests). Needs guests on in that game.',
  },
  'features.rivalries': {
    label: 'Rivals & pairs',
    hint: 'Pair of the week, biggest fan and rivals in the weekly awards, and “agrees most with” on your own member card.',
  },
  'features.widgets': {
    label: 'Home screen widget',
    hint: 'iOS / Android “question of the day” widget data. Off = the widget shows no groups.',
  },
  'limits.questionSwapsPerDay': {
    label: 'Question swaps per question',
    hint: 'How many times a group admin may replace the question of the day before anyone has answered. 0 = off.',
    min: 0,
    max: 5,
    integer: true,
  },
  'ads.nativeEnabled': {
    label: 'Native ad cards',
    hint: 'One labelled ad card in passive lists (home, pack catalog, history). Never for premium profiles or premium groups.',
  },
  'ads.interstitialEnabled': {
    label: 'Interstitial ads',
    hint: 'Full-screen ad at a natural break: leaving seen results or a finished quick game. Never before or during voting. Off by default — turn on carefully and watch retention.',
  },
  'ads.interstitialFrequency': {
    label: 'Interstitial every N breaks',
    hint: 'An interstitial can show on every N-th break (3 = every third).',
    min: 1,
    max: 20,
    integer: true,
  },
  'ads.interstitialMinIntervalSec': {
    label: 'Seconds between interstitials',
    hint: 'Minimum time between two interstitials on one device.',
    min: 30,
    max: 3600,
    integer: true,
  },
  'ads.interstitialPerDay': {
    label: 'Interstitials per day',
    hint: 'Daily cap per device. 0 = none.',
    min: 0,
    max: 20,
    integer: true,
  },
  'ads.newUserGraceDays': {
    label: 'Ad-free days for new accounts',
    hint: 'New accounts see no native or interstitial ads for this many days (rewarded videos are always available).',
    min: 0,
    max: 30,
    integer: true,
  },
};
