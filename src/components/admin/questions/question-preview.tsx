'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Loader2, Shuffle, Users } from 'lucide-react';
import { useState } from 'react';

import { adminPreviewQuestion } from '@/api/generated/endpoints/admin-content/admin-content';
import type { AdminPreviewOption, AdminPreviewQuestionRequestTemplate } from '@/api/generated/model';
import { Button } from '@/components/ui/button';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { cn } from '@/lib/utils';
import { IssueList, LocaleSwitch } from '@/components/admin/packs/form-bits';
import { apiIssues, contentErrorMessage, type FieldIssue, type Locale } from '@/components/admin/packs/lib';
import { SimpleSelect } from '@/components/admin/packs/simple-select';
import { QUESTION_TYPES } from './question-types';

const MEMBER_COUNTS = [3, 4, 5, 6, 8, 10, 12];

/**
 * Live preview via `POST /v1/admin/questions/preview`: renders the template with fake members, exactly like the
 * backend renders it for a group. The form reads `issues` from the result to show the backend rules inline.
 */
export function useQuestionPreview(template: AdminPreviewQuestionRequestTemplate | null) {
  const [memberCount, setMemberCount] = useState(5);
  const [seed, setSeed] = useState(0);
  const debounced = useDebouncedValue(template, 400);
  const query = useQuery({
    queryKey: ['/v1/admin/questions/preview', debounced, memberCount, seed],
    queryFn: ({ signal }) => adminPreviewQuestion({ template: debounced!, memberCount }, { signal }),
    enabled: debounced !== null,
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: Infinity,
  });
  /** Rule issues of the current template (backend `questionIssues`), empty while typing / on request errors. */
  const issues: FieldIssue[] = template !== null && debounced === template ? (query.data?.issues ?? []) : [];
  return { query, template, debounced, memberCount, setMemberCount, reroll: () => setSeed((s) => s + 1), issues };
}

export type QuestionPreviewState = ReturnType<typeof useQuestionPreview>;

export function QuestionPreview({
  preview,
  locale,
  onLocaleChange,
}: {
  preview: QuestionPreviewState;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
}) {
  const { query, template, debounced, memberCount, setMemberCount, reroll } = preview;
  const requestIssues = apiIssues(query.error);
  const data = query.data;
  const rendered = data?.locales?.[locale] ?? data?.locales?.en ?? null;
  const meta = template ? QUESTION_TYPES[template.type] : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-bold">Live preview</h3>
        <div className="flex items-center gap-2">
          {query.isFetching ? <Loader2 className="size-4 animate-spin text-text-muted" aria-label="Rendering" /> : null}
          <LocaleSwitch value={locale} onChange={onLocaleChange} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
        <Users className="size-4" aria-hidden />
        <SimpleSelect
          size="sm"
          ariaLabel="Fake members"
          value={String(memberCount)}
          onChange={(v) => setMemberCount(Number(v))}
          options={MEMBER_COUNTS.map((n) => ({ value: String(n), label: `${n} members` }))}
          className="min-w-28"
        />
        <Button type="button" variant="ghost" size="sm" onClick={reroll} disabled={!debounced}>
          <Shuffle aria-hidden />
          Re-roll
        </Button>
      </div>

      {template === null ? (
        <p className="rounded-card border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted">
          Type the English question text to see the preview.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-3 rounded-card bg-linear-to-br from-primary to-primary-deep p-5 text-on-dark">
            <div className="flex flex-wrap gap-1.5">
              {meta ? (
                <span className="inline-flex h-6 items-center rounded-pill bg-on-dark/15 px-2.5 text-xs font-semibold">{meta.label}</span>
              ) : null}
            </div>
            <p className="font-display text-xl leading-snug font-extrabold text-balance">
              {rendered?.text ?? (query.isPending ? '…' : template.text[locale] || template.text.en)}
            </p>
          </div>
          {template.type === 'WRITE' ? (
            <p className="rounded-input bg-surface-alt px-3 py-2.5 text-sm text-text-muted">
              ✍️ Each member types a short answer — no options.
            </p>
          ) : null}
          {rendered && rendered.options.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {rendered.options.map((option, i) => (
                <PreviewOption key={`${option.key}-${i}`} option={option} index={i} />
              ))}
            </ul>
          ) : null}
          {data?.members.length ? <p className="text-xs text-text-muted">Fake group: {data.members.join(', ')}</p> : null}
          {data?.issues.length ? <IssueList issues={data.issues} title="Rule issues" /> : null}
          {query.error ? (
            requestIssues.length ? (
              <IssueList issues={requestIssues} title="Can't render yet" />
            ) : (
              <IssueList issues={[{ path: '', message: contentErrorMessage(query.error) }]} title="Can't render yet" />
            )
          ) : null}
        </>
      )}
    </div>
  );
}

const BAR_TONES = ['bg-accent text-on-accent', 'bg-pink text-on-light', 'bg-sky text-on-light', 'bg-sun text-on-light'];

function PreviewOption({ option, index }: { option: AdminPreviewOption; index: number }) {
  const initial = option.label.trim().charAt(0).toUpperCase() || '?';
  return (
    <li className="flex h-11 items-center gap-3 rounded-input bg-surface-alt px-3">
      {option.kind === 'member' ? (
        <span
          className={cn(
            'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
            BAR_TONES[index % BAR_TONES.length],
          )}
        >
          {initial}
        </span>
      ) : (
        <span className="w-7 shrink-0 text-center text-lg" aria-hidden>
          {option.emoji ?? (option.kind === 'team' ? '🛡️' : '•')}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate font-medium">{option.label}</span>
      <span className="text-xs text-text-muted">{option.kind}</span>
    </li>
  );
}
