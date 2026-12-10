'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Loader2, RotateCcw, TriangleAlert, Undo2 } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { toast } from 'sonner';

import {
  getAdminGetConfigQueryKey,
  useAdminGetConfig,
  useAdminResetConfigSection,
  useAdminUpdateConfigSection,
} from '@/api/generated/endpoints/admin-ops/admin-ops';
import type { AdminConfigOverride, AdminConfigSection, AdminConfigState } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { DateTime } from '@/components/admin/format';
import { InlineError, IssueList } from '@/components/admin/packs/form-bits';
import { apiIssues, contentErrorMessage, type FieldIssue } from '@/components/admin/packs/lib';
import { ErrorState } from '@/components/admin/states';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  FIELD_INFO,
  humanize,
  isPlainObject,
  kindOf,
  numberIssue,
  parseDraft,
  preview,
  sameValue,
  SECTION_INFO,
  toDraft,
  type FieldDraft,
  type FieldKind,
} from './config-fields';

/** App config (PLAN §10.8): one form per AppConfig section, generated from the default values' shapes. */
export function ConfigEditor() {
  const query = useAdminGetConfig();

  return (
    <div className="flex flex-col gap-6">
      <div role="note" className="flex items-start gap-3 rounded-card border border-sun/50 bg-sun-soft px-4 py-3 text-sm">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-sun-text" aria-hidden />
        <p>
          <span className="font-semibold text-sun-text">Changes apply to every app immediately.</span> The apps read this through{' '}
          <code className="font-mono text-xs">GET /v1/config</code> — prices, rewards and limits change for all users the moment you save.
          Every save and reset is written to the audit log.
        </p>
      </div>

      {query.isPending ? (
        <div className="grid gap-6 xl:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-80 rounded-card" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <>
          <nav aria-label="Sections" className="flex flex-wrap gap-1.5">
            {query.data.sections.map((section) => {
              const overridden = query.data.overrides.some((o) => o.section === section);
              return (
                <a
                  key={section}
                  href={`#config-${section}`}
                  className="inline-flex h-7 items-center gap-1.5 rounded-pill bg-surface px-3 text-xs font-semibold text-text-muted hover:text-text"
                >
                  {SECTION_INFO[section]?.title ?? humanize(section)}
                  {overridden ? <span aria-label="has overrides" className="size-1.5 rounded-full bg-highlight" /> : null}
                </a>
              );
            })}
          </nav>
          <div className="grid items-start gap-6 xl:grid-cols-2">
            {query.data.sections.map((section) => {
              const override = query.data.overrides.find((o) => o.section === section) ?? null;
              const effective = (query.data.effective as unknown as Record<string, unknown>)[section];
              return (
                <ConfigSectionCard
                  key={`${section}-${override?.updatedAt ?? 'default'}-${JSON.stringify(effective)}`}
                  section={section}
                  defaults={(query.data.defaults as unknown as Record<string, unknown>)[section]}
                  effective={effective}
                  override={override}
                />
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

type FieldSpec = { key: string; kind: FieldKind; defaultValue: unknown; overrideValue: unknown; overridden: boolean };

function ConfigSectionCard({
  section,
  defaults,
  effective,
  override,
}: {
  section: AdminConfigSection;
  defaults: unknown;
  effective: unknown;
  override: AdminConfigOverride | null;
}) {
  const queryClient = useQueryClient();
  const info = SECTION_INFO[section] ?? { title: humanize(section), description: '' };
  const isObject = isPlainObject(defaults);

  /** Object sections → one field per key; anything else → a single field for the whole value. */
  const fields = useMemo<FieldSpec[]>(() => {
    if (!isObject) {
      return [{ key: '', kind: kindOf(defaults), defaultValue: defaults, overrideValue: override?.value, overridden: override !== null }];
    }
    const d = defaults as Record<string, unknown>;
    const e = isPlainObject(effective) ? effective : {};
    const o = isPlainObject(override?.value) ? override.value : {};
    const keys = [...new Set([...Object.keys(d), ...Object.keys(e)])];
    return keys.map((key) => ({
      key,
      kind: kindOf(key in d ? d[key] : e[key]),
      defaultValue: d[key],
      overrideValue: o[key],
      overridden: key in o,
    }));
  }, [defaults, effective, override, isObject]);

  const initialDrafts = useMemo(() => {
    const e = isPlainObject(effective) ? effective : {};
    return Object.fromEntries(fields.map((f) => [f.key, toDraft(f.kind, isObject ? e[f.key] : effective)])) as Record<string, FieldDraft>;
  }, [fields, effective, isObject]);

  const [drafts, setDrafts] = useState(initialDrafts);
  const update = useAdminUpdateConfigSection();
  const reset = useAdminResetConfigSection();

  const parsed = fields.map((f) => {
    const result = parseDraft(f.kind, drafts[f.key]!);
    // Per-key range / whole-number rules (FIELD_INFO), e.g. the awards hour 0–23.
    const rangeError = result.ok && f.kind === 'number' && f.key ? numberIssue(FIELD_INFO[`${section}.${f.key}`], result.value) : null;
    return { field: f, result: rangeError ? ({ ok: false, error: rangeError } as const) : result };
  });
  const localErrors = parsed.flatMap(({ field, result }) =>
    result.ok ? [] : [{ path: field.key ? `${section}.${field.key}` : section, message: result.error }],
  );
  const values = Object.fromEntries(parsed.map(({ field, result }) => [field.key, result.ok ? result.value : undefined]));
  const nextValue: unknown = isObject ? values : values[''];
  const dirty = !sameValue(nextValue, effective) && localErrors.length === 0;
  const changedKeys = new Set(
    isObject
      ? fields.filter((f) => !sameValue(values[f.key], (effective as Record<string, unknown> | undefined)?.[f.key])).map((f) => f.key)
      : dirty
        ? ['']
        : [],
  );

  const serverIssues = apiIssues(update.error);
  const issuesFor = (key: string): FieldIssue[] => {
    const path = key ? `${section}.${key}` : section;
    return [...localErrors, ...serverIssues].filter(
      (i) => i.path === path || i.path.startsWith(`${path}.`) || (!key && i.path.startsWith(`${section}.`)),
    );
  };

  const applyState = (state: AdminConfigState) => queryClient.setQueryData(getAdminGetConfigQueryKey(), state);

  async function save() {
    if (!dirty) return;
    // Object sections store only what differs from the defaults (so future default changes still apply);
    // arrays / records are stored whole.
    let value: unknown = nextValue;
    if (isObject) {
      const d = defaults as Record<string, unknown>;
      value = Object.fromEntries(Object.entries(values).filter(([key, v]) => !sameValue(v, d[key])));
      if (Object.keys(value as object).length === 0) {
        try {
          applyState(await reset.mutateAsync({ section }));
          toast.success(`${info.title}: back to defaults.`);
        } catch (error) {
          toast.error(`Couldn't save ${info.title}`, { description: contentErrorMessage(error) });
        }
        return;
      }
    }
    try {
      applyState(await update.mutateAsync({ section, data: { value } }));
      toast.success(`${info.title} saved — live for all apps.`);
    } catch (error) {
      toast.error(`Couldn't save ${info.title}`, { description: contentErrorMessage(error) });
    }
  }

  return (
    <section id={`config-${section}`} className="flex scroll-mt-6 flex-col gap-4 rounded-card border border-border bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            {info.title}
            <code className="font-mono text-xs font-normal text-text-muted">{section}</code>
          </h2>
          {info.description ? <p className="text-sm text-text-muted">{info.description}</p> : null}
        </div>
        {override ? (
          <StatusBadge tone="primary">
            Overridden · <DateTime value={override.updatedAt} />
          </StatusBadge>
        ) : (
          <StatusBadge>Defaults</StatusBadge>
        )}
      </div>

      <div className="flex flex-col divide-y divide-border">
        {fields.map((field) => (
          <ConfigField
            key={field.key || section}
            section={section}
            field={field}
            draft={drafts[field.key]!}
            changed={changedKeys.has(field.key)}
            issues={issuesFor(field.key)}
            onChange={(v) => setDrafts((d) => ({ ...d, [field.key]: v }))}
            onUseDefault={() => setDrafts((d) => ({ ...d, [field.key]: toDraft(field.kind, field.defaultValue) }))}
          />
        ))}
      </div>

      {serverIssues.length ? <IssueList issues={serverIssues} title="Rejected by the server" /> : null}
      {update.error && !serverIssues.length ? <InlineError message={contentErrorMessage(update.error)} /> : null}

      <div className="flex flex-wrap items-center gap-2">
        <ConfirmDialog
          trigger={
            <Button variant="ghost" disabled={!override || reset.isPending}>
              <RotateCcw aria-hidden />
              Reset to default
            </Button>
          }
          title={`Reset ${info.title} to defaults?`}
          description="The override is removed and every app gets the built-in defaults immediately."
          confirmLabel="Reset section"
          onConfirm={async () => {
            try {
              applyState(await reset.mutateAsync({ section }));
              toast.success(`${info.title}: back to defaults.`);
            } catch (error) {
              throw new Error(contentErrorMessage(error));
            }
          }}
        />
        <span className={cn('ml-auto text-sm', dirty ? 'text-sun-text' : 'text-text-muted')}>
          {localErrors.length
            ? 'Fix the errors'
            : dirty
              ? `${changedKeys.size} unsaved change${changedKeys.size === 1 ? '' : 's'}`
              : 'No changes'}
        </span>
        <Button
          variant="ghost"
          disabled={!dirty && !localErrors.length}
          onClick={() => {
            setDrafts(initialDrafts);
            update.reset();
          }}
        >
          Discard
        </Button>
        <ConfirmDialog
          trigger={
            <Button disabled={!dirty || update.isPending || reset.isPending}>
              {update.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Save section
            </Button>
          }
          destructive={false}
          title={`Save ${info.title}?`}
          description="This goes live for every app right away."
          confirmLabel="Save & apply"
          onConfirm={save}
        >
          <ul className="flex flex-col gap-1 rounded-input bg-surface-alt px-3 py-2 text-sm">
            {fields
              .filter((f) => changedKeys.has(f.key))
              .map((f) => {
                const before = isObject ? (effective as Record<string, unknown>)[f.key] : effective;
                return (
                  <li key={f.key || section} className="flex flex-wrap gap-x-2">
                    <span className="font-mono text-xs">{f.key || section}</span>
                    <span className="text-text-muted">{preview(before)}</span>
                    <span aria-hidden>→</span>
                    <span className="font-semibold">{preview(values[f.key])}</span>
                  </li>
                );
              })}
          </ul>
        </ConfirmDialog>
      </div>
    </section>
  );
}

function ConfigField({
  section,
  field,
  draft,
  changed,
  issues,
  onChange,
  onUseDefault,
}: {
  section: string;
  field: FieldSpec;
  draft: FieldDraft;
  changed: boolean;
  issues: FieldIssue[];
  onChange: (value: FieldDraft) => void;
  onUseDefault: () => void;
}) {
  const id = useId();
  const info = field.key ? FIELD_INFO[`${section}.${field.key}`] : undefined;
  const label = info?.label ?? (field.key ? humanize(field.key) : humanize(section));
  const parsedDraft = parseDraft(field.kind, draft);
  const isDefault = parsedDraft.ok && sameValue(parsedDraft.value, field.defaultValue);
  const wide = field.kind === 'json';

  const control =
    field.kind === 'boolean' ? (
      <Switch id={id} checked={Boolean(draft)} onCheckedChange={onChange} />
    ) : field.kind === 'json' ? (
      <Textarea
        id={id}
        value={String(draft)}
        onChange={(e) => onChange(e.target.value)}
        rows={Math.min(14, String(draft).split('\n').length + 1)}
        spellCheck={false}
        className="font-mono text-xs"
        aria-invalid={issues.length > 0 || undefined}
      />
    ) : (
      <Input
        id={id}
        type={field.kind === 'number' ? 'number' : 'text'}
        step={field.kind === 'number' ? (info?.integer ? 1 : 'any') : undefined}
        min={field.kind === 'number' ? info?.min : undefined}
        max={field.kind === 'number' ? info?.max : undefined}
        value={String(draft)}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          field.kind === 'number' ? 'w-32 text-right tabular-nums' : 'w-full sm:w-64',
          field.kind === 'stringList' && 'font-mono text-xs',
        )}
        aria-invalid={issues.length > 0 || undefined}
      />
    );

  return (
    <div className={cn('flex gap-3 py-3', wide ? 'flex-col' : 'flex-col sm:flex-row sm:items-center sm:justify-between')}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <label htmlFor={id} className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {label}
          {changed ? (
            <StatusBadge tone="warning">Edited</StatusBadge>
          ) : field.overridden ? (
            <StatusBadge tone="primary">Override</StatusBadge>
          ) : null}
        </label>
        {info?.hint ? <span className="text-xs text-text-muted">{info.hint}</span> : null}
        <span className="flex flex-wrap items-center gap-x-3 text-xs text-text-muted">
          {field.key ? <code className="font-mono">{field.key}</code> : null}
          <span>
            Default: <span className="font-mono">{preview(field.defaultValue)}</span>
          </span>
          {field.overridden ? (
            <span>
              Override: <span className="font-mono text-primary-text">{preview(field.overrideValue)}</span>
            </span>
          ) : null}
          {field.kind === 'stringList' ? <span>Comma-separated</span> : null}
          {!isDefault && field.defaultValue !== undefined ? (
            <button type="button" onClick={onUseDefault} className="inline-flex items-center gap-1 text-highlight hover:underline">
              <Undo2 className="size-3" aria-hidden /> Use default
            </button>
          ) : null}
        </span>
        {issues.length ? <IssueList issues={issues} compact /> : null}
      </div>
      <div className={cn(wide ? 'w-full' : 'shrink-0')}>{control}</div>
    </div>
  );
}
