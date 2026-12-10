'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import {
  getAdminListPackSectionsQueryKey,
  getAdminListPacksQueryKey,
  useAdminCreatePackSection,
  useAdminDeletePackSection,
  useAdminListPackSections,
  useAdminReorderPackSections,
  useAdminUpdatePackSection,
} from '@/api/generated/endpoints/admin-content/admin-content';
import type { AdminPackSection } from '@/api/generated/model';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { ErrorState } from '@/components/admin/states';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Field, InlineError, IssueList, Panel, ToggleRow } from './form-bits';
import { apiIssues, contentErrorMessage, slugify, SLUG_PATTERN, toastError } from './lib';
import { SortableList } from './sortable-list';

/** Pack sections (PLAN §10.4): list, create/edit, delete empty ones, drag & drop order. */
export function SectionsManager() {
  const queryClient = useQueryClient();
  const query = useAdminListPackSections();
  const [draft, setDraft] = useState<AdminPackSection[] | null>(null);
  const [editing, setEditing] = useState<AdminPackSection | 'new' | null>(null);

  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getAdminListPackSectionsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getAdminListPacksQueryKey() }),
    ]);

  const reorder = useAdminReorderPackSections({
    mutation: {
      onSuccess: (data) => {
        queryClient.setQueryData(getAdminListPackSectionsQueryKey(), data);
        setDraft(null);
        toast.success('Section order saved.');
        void queryClient.invalidateQueries({ queryKey: getAdminListPacksQueryKey() });
      },
      onError: (error) => toastError("Couldn't save the order", error),
    },
  });

  const remove = useAdminDeletePackSection();

  const sections = draft ?? query.data?.items ?? [];

  return (
    <Panel
      title="Sections"
      description="Groups of packs in the app's Packs tab, in this order. Drag rows or use the arrows, then save."
      actions={
        <>
          {draft ? (
            <>
              <Button variant="ghost" onClick={() => setDraft(null)} disabled={reorder.isPending}>
                Cancel
              </Button>
              <Button onClick={() => reorder.mutate({ data: { ids: draft.map((s) => s.id) } })} disabled={reorder.isPending}>
                {reorder.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
                Save order
              </Button>
            </>
          ) : null}
          <Button variant="outline" onClick={() => setEditing('new')}>
            <Plus aria-hidden />
            New section
          </Button>
        </>
      }
    >
      {query.isPending ? (
        <div className="flex flex-col gap-1.5">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-11 rounded-input" />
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
      ) : sections.length === 0 ? (
        <p className="text-sm text-text-muted">No sections yet. Packs without a section don&apos;t show up in the Packs tab.</p>
      ) : (
        <SortableList
          items={sections}
          getId={(s) => s.id}
          onReorder={setDraft}
          disabled={reorder.isPending}
          renderItem={(section) => (
            <div className="flex items-center gap-3">
              <span className="w-7 text-center text-lg" aria-hidden>
                {section.emoji ?? '·'}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">
                  {section.name.en}
                  {section.name.bs ? <span className="font-normal text-text-muted"> · {section.name.bs}</span> : null}
                </span>
                <span className="font-mono text-xs text-text-muted">{section.key}</span>
              </div>
              <span className="text-xs text-text-muted tabular-nums">
                {section.packsCount} {section.packsCount === 1 ? 'pack' : 'packs'}
              </span>
              {section.isActive ? null : <StatusBadge>Hidden</StatusBadge>}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${section.name.en}`}
                onClick={() => setEditing(section)}
                disabled={Boolean(draft)}
              >
                <Pencil />
              </Button>
              <ConfirmDialog
                trigger={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete ${section.name.en}`}
                    disabled={section.packsCount > 0 || Boolean(draft)}
                    title={section.packsCount > 0 ? 'Move its packs to another section first' : undefined}
                  >
                    <Trash2 />
                  </Button>
                }
                title={`Delete section "${section.name.en}"?`}
                description="Only empty sections can be deleted. This can't be undone."
                confirmLabel="Delete section"
                onConfirm={async () => {
                  await remove.mutateAsync({ sectionId: section.id });
                  toast.success('Section deleted.');
                  await invalidate();
                }}
              />
            </div>
          )}
        />
      )}

      <SectionDialog
        section={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          void invalidate();
        }}
      />
    </Panel>
  );
}

function SectionDialog({
  section,
  onClose,
  onSaved,
}: {
  section: AdminPackSection | 'new' | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Dialog open={section !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="rounded-card sm:max-w-md">
        {section !== null ? (
          <SectionForm
            key={section === 'new' ? 'new' : section.id}
            section={section === 'new' ? null : section}
            onSaved={onSaved}
            onCancel={onClose}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function SectionForm({ section, onSaved, onCancel }: { section: AdminPackSection | null; onSaved: () => void; onCancel: () => void }) {
  const ids = { key: useId(), en: useId(), bs: useId(), emoji: useId() };
  const [key, setKey] = useState(section?.key ?? '');
  const [keyTouched, setKeyTouched] = useState(Boolean(section));
  const [nameEn, setNameEn] = useState(section?.name.en ?? '');
  const [nameBs, setNameBs] = useState(section?.name.bs ?? '');
  const [emoji, setEmoji] = useState(section?.emoji ?? '');
  const [isActive, setIsActive] = useState(section?.isActive ?? true);
  const [localError, setLocalError] = useState<string | null>(null);

  const create = useAdminCreatePackSection();
  const update = useAdminUpdatePackSection();
  const mutation = section ? update : create;
  const issues = apiIssues(mutation.error);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLocalError(null);
    const k = key.trim();
    if (!nameEn.trim()) return setLocalError('The English name is required.');
    if (!SLUG_PATTERN.test(k) || k.length < 2)
      return setLocalError('Key: 2–60 lowercase letters, digits and dashes (e.g. "most-popular").');
    const body = {
      key: k,
      name: { en: nameEn.trim(), ...(nameBs.trim() ? { bs: nameBs.trim() } : {}) },
      emoji: emoji.trim() || null,
      isActive,
    };
    try {
      if (section) await update.mutateAsync({ sectionId: section.id, data: body });
      else await create.mutateAsync({ data: body });
      toast.success(section ? 'Section updated.' : 'Section created.');
      onSaved();
    } catch {
      // shown inline
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="font-display text-lg font-bold">{section ? 'Edit section' : 'New section'}</DialogTitle>
        <DialogDescription>Shown as a heading above its packs in the app.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <Field label="Name (English)" htmlFor={ids.en}>
          <Input
            id={ids.en}
            value={nameEn}
            maxLength={500}
            onChange={(e) => {
              setNameEn(e.target.value);
              if (!keyTouched) setKey(slugify(e.target.value));
            }}
            autoFocus
          />
        </Field>
        <Field label="Emoji" htmlFor={ids.emoji}>
          <Input id={ids.emoji} value={emoji} maxLength={16} onChange={(e) => setEmoji(e.target.value)} className="text-center" />
        </Field>
      </div>
      <Field label="Name (Bosanski)" htmlFor={ids.bs} hint="Optional — falls back to English.">
        <Input id={ids.bs} value={nameBs} maxLength={500} onChange={(e) => setNameBs(e.target.value)} />
      </Field>
      <Field label="Key" htmlFor={ids.key} hint="Stable identifier (lowercase, dashes).">
        <Input
          id={ids.key}
          value={key}
          maxLength={60}
          className="font-mono"
          onChange={(e) => {
            setKeyTouched(true);
            setKey(e.target.value);
          }}
        />
      </Field>
      <ToggleRow
        label="Visible in the app"
        description="Hidden sections keep their packs but don't show them."
        control={<Switch checked={isActive} onCheckedChange={setIsActive} />}
      />
      <InlineError message={localError ?? (mutation.error && !issues.length ? contentErrorMessage(mutation.error) : null)} />
      <IssueList issues={issues} />
      <DialogFooter className="rounded-b-card">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {section ? 'Save' : 'Create section'}
        </Button>
      </DialogFooter>
    </form>
  );
}
