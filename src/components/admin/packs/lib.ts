import { toast } from 'sonner';

import { isApiError } from '@/api/client';
import type { AdminAgeRating, AdminPackMode } from '@/api/generated/model';
import { errorMessage } from '@/components/admin/states';

/** Content locales edited in the dashboard (PLAN: en + bs for now; en is required, the fallback). */
export const LOCALES = ['en', 'bs'] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_LABELS: Record<Locale, string> = { en: 'English', bs: 'Bosanski' };

type I18nLike = { en: string; bs?: string; [key: string]: unknown } | null | undefined;

/** Text in `locale`, falling back to English. */
export function pickText(value: I18nLike, locale: Locale = 'en'): string {
  if (!value) return '';
  const localized = value[locale];
  return typeof localized === 'string' && localized ? localized : value.en;
}

export const AGE_RATING_LABELS: Record<AdminAgeRating, string> = {
  ALL: 'All ages',
  AGE_16: '16+',
  AGE_18: '18+',
};

export const AGE_RATING_SHORT: Record<AdminAgeRating, string> = { ALL: 'All', AGE_16: '16+', AGE_18: '18+' };

/** Pack mode (PLAN §3.7): DAILY packs feed the group's daily slots, QUICK ("Party") packs are played only in quick game rounds. */
export const PACK_MODE_LABELS: Record<AdminPackMode, string> = { DAILY: 'Daily', QUICK: 'Quick game' };

export const PACK_MODE_HINT =
  'Daily: each unlock opens a question slot that draws a few questions per day. Quick game: a "Party" pack played only in live quick game rounds — bought once per group, replayable, never a daily slot. A quick game pack cannot hold written-answer (WRITE) questions.';

export type FieldIssue = { path: string; message: string };

/**
 * Field-level validation issues from a backend 400:
 * - `INVALID_CHOICE` bodies carry `issues: [{ path, message }]` (question rules, config sections),
 * - the global validation pipe sends `message: string[]` (`"path: message"`-ish strings).
 */
export function apiIssues(error: unknown): FieldIssue[] {
  if (!isApiError(error) || typeof error.body !== 'object' || error.body === null) return [];
  const body = error.body as Record<string, unknown>;
  if (Array.isArray(body.issues)) {
    return body.issues.flatMap((issue) =>
      typeof issue === 'object' && issue !== null && typeof (issue as FieldIssue).message === 'string'
        ? [{ path: String((issue as FieldIssue).path ?? ''), message: (issue as FieldIssue).message }]
        : [],
    );
  }
  if (Array.isArray(body.message)) {
    return body.message.filter((m): m is string => typeof m === 'string').map((message) => ({ path: '', message }));
  }
  return [];
}

/** Issues whose path is `prefix` or starts with `prefix.` */
export function issuesFor(issues: FieldIssue[], prefix: string): FieldIssue[] {
  return issues.filter((i) => i.path === prefix || i.path.startsWith(`${prefix}.`));
}

/** Readable message for content/config mutations (maps backend `code`s). */
export function contentErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    switch (error.code) {
      case 'NOT_FOUND':
        return `${error.message} — it may have been removed; refresh the page.`;
      case 'ALREADY_EXISTS':
        return `${error.message}. Pick a different slug / key.`;
      case 'INVALID_STATE':
        return error.message;
      case 'INVALID_CHOICE': {
        const issues = apiIssues(error);
        // A single issue is shown as-is — e.g. WRITE in a QUICK pack (bulk move has no form to highlight it in).
        if (issues.length === 1) return issues[0]!.message;
        return issues.length ? 'Some fields are invalid — see the highlighted issues.' : error.message;
      }
      case 'IMPORT_INVALID':
        return error.message;
      case 'FORBIDDEN_ROLE':
        return "Your role doesn't allow this.";
      default:
        break;
    }
    if (error.status === 400 && apiIssues(error).length > 1) return 'Some fields are invalid — see the highlighted issues.';
  }
  return errorMessage(error);
}

export function toastError(title: string, error: unknown) {
  toast.error(title, { description: contentErrorMessage(error) });
}

/** Downloads a text file built in the browser (export results). */
export function downloadTextFile(filename: string, content: string, contentType = 'text/plain') {
  const blob = new Blob([content], { type: `${contentType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Small client id for list keys in forms. */
export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** `^[a-z0-9]+(-[a-z0-9]+)*$` — pack slugs and section keys. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
