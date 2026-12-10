import type { AdminQuestionType, QuestionTone } from '@/api/generated/model';
import type { BadgeTone } from '@/components/admin/status-badge';

type OptionRule = {
  min: number;
  max: number;
  /** YES_NO: no options = the default Yes / No. */
  allowNone?: boolean;
  /** What one option represents in the UI. */
  noun: 'Option' | 'Team' | 'Answer';
};

export type QuestionTypeMeta = {
  label: string;
  /** One line for the type picker. */
  description: string;
  example: string;
  /** null = members are the answers (no options). */
  options: OptionRule | null;
  requiredPlaceholders: string[];
  optionalPlaceholders: string[];
  defaultMinMembers: number;
  /** Same defaults as the backend / seed (PLAN §5.1): member-picking types come up more often. */
  defaultWeight: number;
  /** `allowSelf` only matters when members are the answers. */
  usesAllowSelf: boolean;
  tone: BadgeTone;
};

/** PLAN §5 question types — mirrors `question-rules.ts` in the backend. */
export const QUESTION_TYPES: Record<AdminQuestionType, QuestionTypeMeta> = {
  PICK_ONE: {
    label: 'Pick one',
    description: 'Who would most likely… — vote for one member.',
    example: 'Who would survive a zombie apocalypse the longest?',
    options: null,
    requiredPlaceholders: [],
    optionalPlaceholders: [],
    defaultMinMembers: 3,
    defaultWeight: 3,
    usesAllowSelf: true,
    tone: 'primary',
  },
  PICK_MANY: {
    label: 'Pick many',
    description: 'Pick everyone who… — multiple members.',
    example: 'Pick everyone who would go on a trip with zero planning',
    options: null,
    requiredPlaceholders: [],
    optionalPlaceholders: [],
    defaultMinMembers: 3,
    defaultWeight: 3,
    usesAllowSelf: true,
    tone: 'primary',
  },
  ROLE: {
    label: 'Role',
    description: 'Scenario role (class, company…) — vote for one member.',
    example: 'If we were a class, who would be the class clown?',
    options: null,
    requiredPlaceholders: [],
    optionalPlaceholders: [],
    defaultMinMembers: 3,
    defaultWeight: 3,
    usesAllowSelf: true,
    tone: 'primary',
  },
  DUEL_1V1: {
    label: '1 vs 1',
    description: 'Two random members face off; {A} and {B} are their names.',
    example: '{A} vs {B}: who wins an arm-wrestling match?',
    options: null,
    requiredPlaceholders: ['A', 'B'],
    optionalPlaceholders: [],
    defaultMinMembers: 3,
    defaultWeight: 2,
    usesAllowSelf: false,
    tone: 'pink',
  },
  TEAM_2V2: {
    label: '2 vs 2',
    description: 'Two random pairs; optional {A}–{D} placeholders.',
    example: 'Which duo would get kicked out of a library first?',
    options: null,
    requiredPlaceholders: [],
    optionalPlaceholders: ['A', 'B', 'C', 'D'],
    defaultMinMembers: 4,
    defaultWeight: 2,
    usesAllowSelf: false,
    tone: 'pink',
  },
  PREDICT: {
    label: 'Predict',
    description: 'What would {X} do? — {X} is a random member, 2–4 answers.',
    example: '{X} finds €50 on the street. What happens next?',
    options: { min: 2, max: 4, noun: 'Answer' },
    requiredPlaceholders: ['X'],
    optionalPlaceholders: [],
    defaultMinMembers: 3,
    defaultWeight: 2,
    usesAllowSelf: false,
    tone: 'info',
  },
  YES_NO: {
    label: 'Yes / No',
    description: 'Personal question, usually anonymous. Leave options empty for the default Yes / No.',
    example: 'Have you ever pretended to be busy to skip a hangout?',
    options: { min: 2, max: 2, allowNone: true, noun: 'Answer' },
    requiredPlaceholders: [],
    optionalPlaceholders: [],
    defaultMinMembers: 3,
    defaultWeight: 1,
    usesAllowSelf: false,
    tone: 'info',
  },
  WOULD_YOU_RATHER: {
    label: 'Would you rather',
    description: 'A or B — exactly 2 options.',
    example: 'Would you rather know the future or change the past?',
    options: { min: 2, max: 2, noun: 'Option' },
    requiredPlaceholders: [],
    optionalPlaceholders: [],
    defaultMinMembers: 3,
    defaultWeight: 1,
    usesAllowSelf: false,
    tone: 'warning',
  },
  OPTIONS: {
    label: 'Options',
    description: 'Custom answers — 2 to 4 options.',
    example: 'The perfect free Sunday looks like…',
    options: { min: 2, max: 4, noun: 'Option' },
    requiredPlaceholders: [],
    optionalPlaceholders: [],
    defaultMinMembers: 3,
    defaultWeight: 1,
    usesAllowSelf: false,
    tone: 'warning',
  },
  TEAMS: {
    label: 'Teams',
    description: 'Split the group into 2 teams — exactly 2 team options, 4+ members.',
    example: 'Zombie outbreak: who survives and who turns first?',
    options: { min: 2, max: 2, noun: 'Team' },
    requiredPlaceholders: [],
    optionalPlaceholders: [],
    defaultMinMembers: 4,
    defaultWeight: 1,
    usesAllowSelf: false,
    tone: 'success',
  },
  WRITE: {
    label: 'Written answer',
    description: 'Everyone types a short answer — no options. Never played in a quick game.',
    example: 'Describe this group in three words.',
    options: null,
    requiredPlaceholders: [],
    optionalPlaceholders: [],
    defaultMinMembers: 3,
    defaultWeight: 1,
    usesAllowSelf: false,
    tone: 'neutral',
  },
};

/** WRITE (PLAN §3.14) is never played in a quick game — the backend rejects it in a QUICK pack. */
export function typeAllowedInPack(type: AdminQuestionType, packMode: string | null | undefined): boolean {
  return !(type === 'WRITE' && packMode === 'QUICK');
}

export const WRITE_IN_QUICK_HINT = 'Written answers are never played in a quick game, so a QUICK pack cannot hold them.';

export const QUESTION_TYPE_ORDER: AdminQuestionType[] = [
  'PICK_ONE',
  'PICK_MANY',
  'ROLE',
  'DUEL_1V1',
  'TEAM_2V2',
  'PREDICT',
  'YES_NO',
  'WOULD_YOU_RATHER',
  'OPTIONS',
  'TEAMS',
  'WRITE',
];

export function minMembersFloor(type: AdminQuestionType): number {
  return type === 'TEAMS' || type === 'TEAM_2V2' ? 4 : 2;
}

/**
 * Question tone (PLAN §5.4). A group's tone filters only the free daily pool (question of the day + premium bonus);
 * bought packs and quick game are never filtered.
 */
export const QUESTION_TONES: Record<QuestionTone, { label: string; emoji: string; hint: string; tone: BadgeTone }> = {
  MILD: { label: 'Mild', emoji: '🌿', hint: 'Kind or neutral — nobody can be offended. Every group gets it.', tone: 'success' },
  NORMAL: { label: 'Normal', emoji: '😏', hint: 'Friendly teasing. Normal and spicy groups get it.', tone: 'info' },
  SPICY: { label: 'Spicy', emoji: '🌶️', hint: 'Roast, awkward or sharp. Only spicy groups get it (twice as often).', tone: 'danger' },
};

export const QUESTION_TONE_ORDER: QuestionTone[] = ['MILD', 'NORMAL', 'SPICY'];

/** What a group's tone setting means for its free daily pool. */
export const GROUP_TONE_HINT: Record<QuestionTone, string> = {
  MILD: 'Daily pool: mild questions only',
  NORMAL: 'Daily pool: mild + normal questions',
  SPICY: 'Daily pool: everything, spicy twice as often',
};
