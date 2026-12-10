'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import {
  getAdminGetPackQueryKey,
  getAdminListPackQuestionsQueryKey,
  getAdminListPacksQueryKey,
  useAdminCreateQuestion,
  useAdminDeleteQuestion,
  useAdminUpdateQuestion,
} from '@/api/generated/endpoints/admin-content/admin-content';
import type {
  AdminAgeRating,
  AdminCreateQuestionRequest,
  AdminPackDetail,
  AdminPreviewQuestionRequestTemplate,
  AdminQuestion,
  AdminQuestionOption,
  AdminQuestionType,
  QuestionTone,
} from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { DateTime, Num } from '@/components/admin/format';
import { Field, InlineError, IssueList, LocaleSwitch, ToggleRow } from '@/components/admin/packs/form-bits';
import {
  AGE_RATING_LABELS,
  apiIssues,
  contentErrorMessage,
  issuesFor,
  LOCALES,
  uid,
  type FieldIssue,
  type Locale,
} from '@/components/admin/packs/lib';
import { SimpleSelect } from '@/components/admin/packs/simple-select';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { RatingValue } from './question-bits';
import { QuestionPreview, useQuestionPreview } from './question-preview';
import {
  minMembersFloor,
  QUESTION_TONE_ORDER,
  QUESTION_TONES,
  QUESTION_TYPE_ORDER,
  QUESTION_TYPES,
  typeAllowedInPack,
  WRITE_IN_QUICK_HINT,
} from './question-types';

type LocaleText = Record<Locale, string>;
type OptionDraft = { uid: string; key: string; keyTouched: boolean; emoji: string; label: LocaleText };

type QuestionDraft = {
  type: AdminQuestionType;
  text: LocaleText;
  /** Kept when switching to a type without options, so switching back restores them. */
  options: OptionDraft[];
  isAnonymous: boolean;
  allowSelf: boolean;
  minMembers: string;
  ageRating: AdminAgeRating;
  tone: QuestionTone;
  /** '' = the default weight of the type. */
  weight: string;
  tags: string;
  isActive: boolean;
};

const DEFAULT_YES_NO: OptionDraft[] = [
  { uid: 'yes', key: 'yes', keyTouched: true, emoji: '👍', label: { en: 'Yes', bs: 'Da' } },
  { uid: 'no', key: 'no', keyTouched: true, emoji: '👎', label: { en: 'No', bs: 'Ne' } },
];

function blankOption(): OptionDraft {
  return { uid: uid(), key: '', keyTouched: false, emoji: '', label: { en: '', bs: '' } };
}

function optionKey(label: string): string {
  return label
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

function fromQuestion(q: AdminQuestion): QuestionDraft {
  return {
    type: q.type,
    text: { en: q.text.en, bs: typeof q.text.bs === 'string' ? q.text.bs : '' },
    options: (q.options ?? []).map((o) => ({
      uid: uid(),
      key: o.key,
      keyTouched: true,
      emoji: o.emoji ?? '',
      label: { en: o.label.en, bs: typeof o.label.bs === 'string' ? o.label.bs : '' },
    })),
    isAnonymous: q.isAnonymous,
    allowSelf: q.allowSelf,
    minMembers: String(q.minMembers),
    ageRating: q.ageRating,
    tone: q.tone,
    weight: String(q.weight),
    tags: q.tags.join(', '),
    isActive: q.isActive,
  };
}

function emptyDraft(pack: AdminPackDetail): QuestionDraft {
  return {
    type: 'PICK_ONE',
    text: { en: '', bs: '' },
    options: [],
    isAnonymous: false,
    allowSelf: true,
    minMembers: '3',
    ageRating: pack.ageRating,
    tone: 'NORMAL',
    weight: '',
    tags: '',
    isActive: true,
  };
}

function i18n(value: LocaleText) {
  return { en: value.en.trim(), ...(value.bs.trim() ? { bs: value.bs.trim() } : {}) };
}

/** Options as sent to the API for the draft's type (null = members are the answers / default Yes-No). */
function requestOptions(d: QuestionDraft): AdminQuestionOption[] | null {
  const rule = QUESTION_TYPES[d.type].options;
  if (!rule || d.options.length === 0) return null;
  return d.options.map((o) => ({ key: o.key.trim(), emoji: o.emoji.trim() || null, label: i18n(o.label) }));
}

/** Like `requestOptions`, but half-typed options get stand-in labels/keys so the preview keeps rendering while editing. */
function previewOptions(d: QuestionDraft): AdminQuestionOption[] | null {
  const options = requestOptions(d);
  if (!options) return null;
  const noun = QUESTION_TYPES[d.type].options?.noun ?? 'Option';
  return options.map((o, i) => ({
    key: /^[A-Za-z0-9_-]{1,40}$/.test(o.key) ? o.key : `option_${i + 1}`,
    emoji: o.emoji,
    label: { ...o.label, en: o.label.en || `${noun} ${i + 1}` },
  }));
}

function toRequest(d: QuestionDraft): AdminCreateQuestionRequest {
  const weight = d.weight.trim() === '' ? null : Number(d.weight);
  return {
    type: d.type,
    text: i18n(d.text),
    options: requestOptions(d),
    isAnonymous: d.isAnonymous,
    allowSelf: QUESTION_TYPES[d.type].usesAllowSelf ? d.allowSelf : true,
    minMembers: Number(d.minMembers),
    ageRating: d.ageRating,
    tone: d.tone,
    tags: d.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    weight,
    isActive: d.isActive,
  };
}

/** Field checks the backend would also do; the per-type rules come back from the live preview. */
function localIssues(d: QuestionDraft, packMode: AdminPackDetail['mode']): FieldIssue[] {
  const issues: FieldIssue[] = [];
  if (!typeAllowedInPack(d.type, packMode)) issues.push({ path: 'type', message: WRITE_IN_QUICK_HINT });
  if (!d.text.en.trim()) issues.push({ path: 'text.en', message: 'The English text is required' });
  const rule = QUESTION_TYPES[d.type].options;
  if (rule) {
    const n = d.options.length;
    if (!(rule.allowNone && n === 0) && (n < rule.min || n > rule.max)) {
      issues.push({
        path: 'options',
        message: rule.min === rule.max ? `Needs exactly ${rule.min} options` : `Needs ${rule.min}–${rule.max} options`,
      });
    }
    d.options.forEach((o, i) => {
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(o.key.trim()))
        issues.push({ path: `options.${i}.key`, message: 'Key: letters, digits, - and _ (max 40)' });
      if (!o.label.en.trim()) issues.push({ path: `options.${i}.label.en`, message: 'English label is required' });
    });
    const keys = d.options.map((o) => o.key.trim()).filter(Boolean);
    if (new Set(keys).size !== keys.length) issues.push({ path: 'options', message: 'Option keys must be unique' });
  }
  const min = Number(d.minMembers);
  const floor = minMembersFloor(d.type);
  if (!Number.isInteger(min) || min < floor || min > 30)
    issues.push({ path: 'minMembers', message: `Whole number between ${floor} and 30` });
  if (d.weight.trim() !== '') {
    const w = Number(d.weight);
    if (!Number.isFinite(w) || w <= 0 || w > 100) issues.push({ path: 'weight', message: 'Weight must be above 0 and at most 100' });
  }
  const tags = d.tags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  if (tags.length > 10 || tags.some((t) => t.length > 30)) issues.push({ path: 'tags', message: 'Up to 10 tags, 30 characters each' });
  return issues;
}

type SheetState = { mode: 'create' } | { mode: 'edit'; question: AdminQuestion } | null;

/** Create / edit a question in a side sheet: type-aware form + live preview with fake members. */
export function QuestionFormSheet({ pack, state, onClose }: { pack: AdminPackDetail; state: SheetState; onClose: () => void }) {
  return (
    <Sheet open={state !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent
        side="right"
        className="w-full gap-0 overflow-y-auto bg-bg data-[side=right]:w-full data-[side=right]:sm:max-w-[min(72rem,96vw)]"
      >
        {state ? (
          <QuestionForm
            key={state.mode === 'edit' ? `${state.question.id}-${state.question.updatedAt}` : 'create'}
            pack={pack}
            question={state.mode === 'edit' ? state.question : null}
            onClose={onClose}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

export type { SheetState as QuestionSheetState };

function QuestionForm({ pack, question, onClose }: { pack: AdminPackDetail; question: AdminQuestion | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const ids = { text: useId(), min: useId(), weight: useId(), tags: useId() };
  const [draft, setDraft] = useState<QuestionDraft>(() => (question ? fromQuestion(question) : emptyDraft(pack)));
  const [locale, setLocale] = useState<Locale>('en');
  const [submitIssues, setSubmitIssues] = useState<FieldIssue[]>([]);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const create = useAdminCreateQuestion();
  const update = useAdminUpdateQuestion();
  const remove = useAdminDeleteQuestion();
  const saving = create.isPending || update.isPending;
  const saveError = create.error ?? update.error;

  const meta = QUESTION_TYPES[draft.type];
  const rule = meta.options;

  const template = useMemo<AdminPreviewQuestionRequestTemplate | null>(() => {
    if (!draft.text.en.trim()) return null;
    const min = Number(draft.minMembers);
    return {
      type: draft.type,
      text: i18n(draft.text),
      options: previewOptions(draft),
      minMembers: Number.isInteger(min) && min >= 2 && min <= 30 ? min : null,
    };
  }, [draft]);
  const preview = useQuestionPreview(template);

  const serverIssues = apiIssues(saveError);
  const issues = serverIssues.length ? serverIssues : [...submitIssues, ...preview.issues];
  const field = (path: string) => issuesFor(issues, path);

  const set = <K extends keyof QuestionDraft>(key: K, value: QuestionDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  function changeType(type: AdminQuestionType) {
    setDraft((d) => {
      const next = QUESTION_TYPES[type];
      let options = d.options;
      if (next.options) {
        if (!(next.options.allowNone && options.length === 0) && options.length < next.options.min) {
          options = [...options, ...Array.from({ length: next.options.min - options.length }, () => blankOption())];
        }
      }
      const floor = minMembersFloor(type);
      const min = Number(d.minMembers);
      const isNew = question === null;
      return {
        ...d,
        type,
        options,
        minMembers: !Number.isInteger(min) || min < floor ? String(Math.max(floor, next.defaultMinMembers)) : d.minMembers,
        isAnonymous: isNew && type === 'YES_NO' ? true : d.isAnonymous,
      };
    });
  }

  function updateOption(index: number, patch: Partial<OptionDraft>) {
    setDraft((d) => ({
      ...d,
      options: d.options.map((o, i) => {
        if (i !== index) return o;
        const nextOption = { ...o, ...patch };
        if (patch.label && !o.keyTouched) nextOption.key = optionKey(patch.label.en);
        return nextOption;
      }),
    }));
  }

  function insertPlaceholder(p: string) {
    const token = `{${p}}`;
    const el = textRef.current;
    const current = draft.text[locale];
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    const value = current.slice(0, start) + token + current.slice(end);
    setDraft((d) => ({ ...d, text: { ...d.text, [locale]: value } }));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getAdminListPackQuestionsQueryKey(pack.id) }),
      queryClient.invalidateQueries({ queryKey: getAdminGetPackQueryKey(pack.id) }),
      queryClient.invalidateQueries({ queryKey: getAdminListPacksQueryKey() }),
    ]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    create.reset();
    update.reset();
    const found = localIssues(draft, pack.mode);
    setSubmitIssues(found);
    if (found.length) {
      const bad = found.find((i) => i.path.endsWith('.bs')) ? 'bs' : 'en';
      setLocale(bad);
      return;
    }
    const body = toRequest(draft);
    try {
      if (question) await update.mutateAsync({ questionId: question.id, data: body });
      else await create.mutateAsync({ packId: pack.id, data: body });
      toast.success(question ? 'Question saved.' : 'Question added.');
      await invalidate();
      onClose();
    } catch (error) {
      toast.error("Couldn't save the question", { description: contentErrorMessage(error) });
    }
  }

  const placeholders = [...meta.requiredPlaceholders, ...meta.optionalPlaceholders];
  const missingBs = LOCALES.filter((l) => l !== 'en' && draft.text.en && !draft.text[l]);
  const invalidLocales = LOCALES.filter((l) => issues.some((i) => i.path === `text.${l}` || i.path.endsWith(`label.${l}`)));
  const usingDefaultYesNo = draft.type === 'YES_NO' && draft.options.length === 0;

  return (
    <form onSubmit={onSubmit} className="flex min-h-full flex-col">
      <SheetHeader className="border-b border-border px-6 py-4">
        <SheetTitle className="font-display text-xl font-bold">{question ? 'Edit question' : 'New question'}</SheetTitle>
        <SheetDescription>
          {pack.emoji} {pack.name.en}
          {question ? (
            <span className="ml-2 inline-flex flex-wrap items-center gap-2">
              · used <Num value={question.timesUsed} />× · rating{' '}
              <RatingValue rating={question.rating} up={question.ratingUp} down={question.ratingDown} />
              {question.openReports > 0 ? <StatusBadge tone="danger">{question.openReports} open reports</StatusBadge> : null}
              {question.pinnedFor ? (
                <StatusBadge tone="info">
                  Pinned <DateTime value={question.pinnedFor} mode="date" />
                </StatusBadge>
              ) : null}
            </span>
          ) : null}
        </SheetDescription>
      </SheetHeader>

      <div className="grid flex-1 gap-8 px-6 py-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <Field
            label="Type"
            issues={field('type')}
            hint={
              pack.mode === 'QUICK' ? (
                <>
                  {meta.description} <span className="text-text-muted">· {WRITE_IN_QUICK_HINT}</span>
                </>
              ) : (
                meta.description
              )
            }
          >
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {QUESTION_TYPE_ORDER.map((type) => {
                const blocked = !typeAllowedInPack(type, pack.mode) && draft.type !== type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => changeType(type)}
                    aria-pressed={draft.type === type}
                    disabled={blocked}
                    title={blocked ? WRITE_IN_QUICK_HINT : undefined}
                    className={cn(
                      'rounded-input border px-2 py-2 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40',
                      draft.type === type
                        ? 'border-primary bg-primary-soft text-primary-text'
                        : 'border-border bg-surface text-text-muted hover:text-text',
                    )}
                  >
                    {QUESTION_TYPES[type].label}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field
            label={`Question (${locale})`}
            htmlFor={ids.text}
            issues={field(`text.${locale}`)}
            aside={<LocaleSwitch value={locale} onChange={setLocale} missing={missingBs} invalid={invalidLocales} />}
            hint={
              placeholders.length ? (
                <span className="flex flex-wrap items-center gap-1.5">
                  {meta.requiredPlaceholders.length ? 'Required in every language:' : 'Optional placeholders:'}
                  {placeholders.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => insertPlaceholder(p)}
                      className="rounded-sm bg-primary-soft px-1.5 font-mono text-primary-text hover:bg-primary hover:text-on-dark"
                      title="Insert at cursor"
                    >
                      {`{${p}}`}
                    </button>
                  ))}
                  <span>— replaced by member names.</span>
                </span>
              ) : (
                <>e.g. “{meta.example}”</>
              )
            }
          >
            <Textarea
              id={ids.text}
              ref={textRef}
              rows={3}
              maxLength={500}
              value={draft.text[locale]}
              onChange={(e) => setDraft((d) => ({ ...d, text: { ...d.text, [locale]: e.target.value } }))}
              placeholder={locale === 'bs' ? draft.text.en || meta.example : meta.example}
              className="text-base"
            />
          </Field>

          {rule ? (
            <Field
              label={`${rule.noun}s`}
              issues={issuesFor(issues, 'options').filter((i) => i.path === 'options')}
              hint={
                rule.allowNone
                  ? 'Leave empty for the default 👍 Yes / 👎 No, or set exactly 2 custom answers.'
                  : rule.min === rule.max
                    ? `Exactly ${rule.min}.`
                    : `${rule.min}–${rule.max}.`
              }
            >
              {usingDefaultYesNo ? (
                <div className="flex items-center justify-between gap-3 rounded-input bg-surface-alt/60 px-3 py-2.5 text-sm">
                  <span>Default answers: 👍 Yes · 👎 No</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      set(
                        'options',
                        DEFAULT_YES_NO.map((o) => ({ ...o, uid: uid() })),
                      )
                    }
                  >
                    Customize
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {draft.options.map((option, index) => {
                    const prefix = `options.${index}`;
                    const optionIssues = issuesFor(issues, prefix);
                    return (
                      <div key={option.uid} className="flex flex-col gap-1.5 rounded-input border border-border bg-surface p-2.5">
                        <div className="grid grid-cols-[3.25rem_minmax(0,1fr)_8rem_auto] items-center gap-2">
                          <Input
                            aria-label={`${rule.noun} ${index + 1} emoji`}
                            value={option.emoji}
                            maxLength={16}
                            placeholder="🙂"
                            onChange={(e) => updateOption(index, { emoji: e.target.value })}
                            className="text-center text-lg"
                          />
                          <Input
                            aria-label={`${rule.noun} ${index + 1} label (${locale})`}
                            value={option.label[locale]}
                            maxLength={500}
                            placeholder={locale === 'bs' ? option.label.en || `${rule.noun} ${index + 1}` : `${rule.noun} ${index + 1}`}
                            onChange={(e) => updateOption(index, { label: { ...option.label, [locale]: e.target.value } })}
                          />
                          <Input
                            aria-label={`${rule.noun} ${index + 1} key`}
                            value={option.key}
                            maxLength={40}
                            placeholder="key"
                            onChange={(e) => updateOption(index, { key: e.target.value, keyTouched: true })}
                            className="font-mono text-xs"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove ${rule.noun.toLowerCase()} ${index + 1}`}
                            disabled={!rule.allowNone && draft.options.length <= rule.min}
                            onClick={() =>
                              set(
                                'options',
                                draft.options.filter((_, i) => i !== index),
                              )
                            }
                          >
                            <X />
                          </Button>
                        </div>
                        {locale !== 'en' && !option.label[locale] && option.label.en ? (
                          <p className="text-xs text-text-muted">English: {option.label.en}</p>
                        ) : null}
                        {optionIssues.length ? <IssueList issues={optionIssues} compact /> : null}
                      </div>
                    );
                  })}
                  <div className="flex flex-wrap gap-2">
                    {draft.options.length < rule.max ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-fit"
                        onClick={() => set('options', [...draft.options, blankOption()])}
                      >
                        <Plus aria-hidden />
                        Add {rule.noun.toLowerCase()}
                      </Button>
                    ) : null}
                    {rule.allowNone && draft.options.length > 0 ? (
                      <Button type="button" variant="ghost" size="sm" onClick={() => set('options', [])}>
                        Use default Yes / No
                      </Button>
                    ) : null}
                  </div>
                </div>
              )}
            </Field>
          ) : draft.type === 'WRITE' ? (
            <p className="rounded-input bg-surface-alt/60 px-3 py-2.5 text-sm text-text-muted">
              Everyone writes a short answer (up to <code className="font-mono text-xs">limits.writeAnswerMaxLength</code> characters, checked
              against banned words) — no options to set. Answers are revealed after you answer or when the question closes; members can like
              one answer, the most liked is highlighted. On anonymous questions authors are never shown.
            </p>
          ) : (
            <p className="rounded-input bg-surface-alt/60 px-3 py-2.5 text-sm text-text-muted">
              Members of the group are the answers
              {draft.type === 'DUEL_1V1' ? ' (two random members)' : draft.type === 'TEAM_2V2' ? ' (two random pairs)' : ''} — no options to
              set.
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Min. members" htmlFor={ids.min} issues={field('minMembers')} hint={`At least ${minMembersFloor(draft.type)}.`}>
              <Input
                id={ids.min}
                type="number"
                min={minMembersFloor(draft.type)}
                max={30}
                value={draft.minMembers}
                onChange={(e) => set('minMembers', e.target.value)}
              />
            </Field>
            <Field label="Age rating">
              <SimpleSelect
                ariaLabel="Age rating"
                value={draft.ageRating}
                onChange={(v) => set('ageRating', v)}
                options={(Object.keys(AGE_RATING_LABELS) as AdminAgeRating[]).map((v) => ({ value: v, label: AGE_RATING_LABELS[v] }))}
                className="w-full"
              />
            </Field>
            <Field label="Weight" htmlFor={ids.weight} issues={field('weight')} hint={`Empty = type default (${meta.defaultWeight}).`}>
              <Input
                id={ids.weight}
                type="number"
                min={0.1}
                max={100}
                step="any"
                value={draft.weight}
                placeholder={String(meta.defaultWeight)}
                onChange={(e) => set('weight', e.target.value)}
              />
            </Field>
          </div>

          <Field
            label="Tone"
            hint={`${QUESTION_TONES[draft.tone].hint} Tone only filters the free daily pool — bought packs and quick game ignore it.`}
          >
            <div className="grid grid-cols-3 gap-1.5 sm:max-w-md">
              {QUESTION_TONE_ORDER.map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => set('tone', tone)}
                  aria-pressed={draft.tone === tone}
                  className={cn(
                    'rounded-input border px-2 py-2 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    draft.tone === tone
                      ? 'border-primary bg-primary-soft text-primary-text'
                      : 'border-border bg-surface text-text-muted hover:text-text',
                  )}
                >
                  <span aria-hidden>{QUESTION_TONES[tone].emoji}</span> {QUESTION_TONES[tone].label}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Tags" htmlFor={ids.tags} issues={field('tags')} hint="Comma-separated, e.g. food, travel.">
            <Input id={ids.tags} value={draft.tags} onChange={(e) => set('tags', e.target.value)} />
          </Field>

          <div className="grid gap-2 sm:grid-cols-2">
            <ToggleRow
              label="Anonymous"
              description="Results never show who voted what (aggregate from 3 votes)."
              control={<Switch checked={draft.isAnonymous} onCheckedChange={(v) => set('isAnonymous', v)} />}
            />
            {meta.usesAllowSelf ? (
              <ToggleRow
                label="Can vote for themselves"
                description="Voter is among the answers."
                control={<Switch checked={draft.allowSelf} onCheckedChange={(v) => set('allowSelf', v)} />}
              />
            ) : null}
            <ToggleRow
              label="Active"
              description="Inactive questions are never picked."
              control={<Switch checked={draft.isActive} onCheckedChange={(v) => set('isActive', v)} />}
            />
          </div>
        </div>

        <aside className="flex flex-col gap-3 lg:sticky lg:top-0 lg:self-start">
          <QuestionPreview preview={preview} locale={locale} onLocaleChange={setLocale} />
        </aside>
      </div>

      <div className="sticky bottom-0 flex flex-col gap-3 border-t border-border bg-bg/95 px-6 py-4 backdrop-blur">
        {serverIssues.length ? <IssueList issues={serverIssues} title="The server rejected the question" /> : null}
        {saveError && !serverIssues.length ? <InlineError message={contentErrorMessage(saveError)} /> : null}
        {submitIssues.length ? <IssueList issues={submitIssues} title="Fix these first" /> : null}
        <div className="flex flex-wrap items-center gap-2">
          {question ? (
            <ConfirmDialog
              trigger={
                <Button type="button" variant="destructive">
                  <Trash2 aria-hidden />
                  Delete
                </Button>
              }
              title="Delete this question?"
              description="A question that was never played is deleted for good; one that groups already got is only deactivated."
              confirmLabel="Delete question"
              onConfirm={async () => {
                try {
                  const { result } = await remove.mutateAsync({ questionId: question.id });
                  toast.success(result === 'DELETED' ? 'Question deleted.' : 'Question was already played, so it was deactivated.');
                  await invalidate();
                  onClose();
                } catch (error) {
                  throw new Error(contentErrorMessage(error));
                }
              }}
            />
          ) : null}
          <Button type="button" variant="ghost" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {question ? 'Save question' : 'Add question'}
          </Button>
        </div>
      </div>
    </form>
  );
}
