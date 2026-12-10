'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CircleCheck, Download, FileUp, Loader2, Upload } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { toast } from 'sonner';

import {
  adminExportQuestions,
  getAdminGetPackQueryKey,
  getAdminListPackQuestionsQueryKey,
  getAdminListPacksQueryKey,
  useAdminImportQuestions,
} from '@/api/generated/endpoints/admin-content/admin-content';
import type { AdminExportQuestionsFormat, AdminImportResult, AdminPackDetail } from '@/api/generated/model';
import { isApiError } from '@/api/client';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { Num } from '@/components/admin/format';
import { InlineError, Panel } from '@/components/admin/packs/form-bits';
import { contentErrorMessage, downloadTextFile, toastError } from '@/components/admin/packs/lib';
import { StatCard } from '@/components/admin/stat-card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type Format = 'csv' | 'json';

const MAX_CONTENT = 2_000_000;

const CSV_SAMPLE = `type,text_en,text_bs,options,isAnonymous,minMembers,ageRating,weight,tone
PICK_ONE,Who would forget their own birthday?,Ko bi zaboravio vlastiti rođendan?,,,,,,MILD
DUEL_1V1,{A} vs {B}: who parks better?,{A} protiv {B}: ko bolje parkira?,,,,,,
YES_NO,Have you ever faked being busy?,Jesi li ikad glumio da si zauzet?,,true,,,,SPICY
WRITE,Describe this group in three words.,Opiši ovu grupu u tri riječi.,,,,,,MILD`;

const JSON_SAMPLE = `[
  { "type": "PICK_ONE", "tone": "MILD", "text": { "en": "Who would cry at a cartoon?", "bs": "Ko bi zaplakao na crtanom filmu?" } },
  {
    "type": "WOULD_YOU_RATHER",
    "text": { "en": "Would you rather fly or be invisible?", "bs": "Da li bi radije letio ili bio nevidljiv?" },
    "options": [
      { "key": "fly", "emoji": "🕊️", "label": { "en": "Fly", "bs": "Letjeti" } },
      { "key": "invisible", "emoji": "👻", "label": { "en": "Be invisible", "bs": "Biti nevidljiv" } }
    ]
  }
]`;

function guessFormat(name: string, content: string): Format {
  if (/\.json$/i.test(name)) return 'json';
  if (/\.csv$/i.test(name)) return 'csv';
  const first = content.trimStart()[0];
  return first === '[' || first === '{' ? 'json' : 'csv';
}

/** The import result travels in the 400 body when a real import finds errors (nothing is written then). */
function resultFromError(error: unknown): AdminImportResult | null {
  if (!isApiError(error) || typeof error.body !== 'object' || error.body === null) return null;
  const body = error.body as Partial<AdminImportResult>;
  return Array.isArray(body.errors) && typeof body.total === 'number' ? (body as AdminImportResult) : null;
}

/** "Import / export" tab: paste or upload CSV/JSON → dry run → per-row errors → import; export as a file. */
export function ImportExportTab({ pack }: { pack: AdminPackDetail }) {
  const queryClient = useQueryClient();
  const fileId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [format, setFormat] = useState<Format>('csv');
  const [content, setContent] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [checked, setChecked] = useState<{ content: string; format: Format; result: AdminImportResult } | null>(null);
  const [lastImport, setLastImport] = useState<AdminImportResult | null>(null);
  const importMutation = useAdminImportQuestions();

  const exportMutation = useMutation({
    mutationFn: (f: AdminExportQuestionsFormat) => adminExportQuestions(pack.id, { format: f }),
    onSuccess: (file) => {
      downloadTextFile(file.filename, file.content, file.contentType);
      toast.success(`Exported ${file.count} question${file.count === 1 ? '' : 's'}.`);
    },
    onError: (error) => toastError("Couldn't export", error),
  });

  const upToDate = checked !== null && checked.content === content && checked.format === format;
  const result = upToDate ? checked.result : null;
  const canImport = result !== null && result.errors.length === 0 && result.valid - result.duplicates > 0;
  const tooBig = content.length > MAX_CONTENT;
  const errorResult = resultFromError(importMutation.error);
  const shownErrors = (result ?? errorResult)?.errors ?? [];

  async function readFile(file: File) {
    if (file.size > MAX_CONTENT) {
      toast.error('File too large', { description: 'Split it into files under 2 MB.' });
      return;
    }
    const text = await file.text();
    setContent(text);
    setFileName(file.name);
    setFormat(guessFormat(file.name, text));
    setLastImport(null);
    importMutation.reset();
  }

  async function dryRun() {
    setLastImport(null);
    try {
      const res = await importMutation.mutateAsync({ packId: pack.id, data: { format, content, dryRun: true } });
      setChecked({ content, format, result: res });
      if (res.errors.length) toast.warning(`${new Set(res.errors.map((e) => e.row)).size} row(s) have errors.`);
      else toast.success(`All ${res.valid} rows are valid.`);
    } catch (error) {
      setChecked(null);
      toastError('Validation failed', error);
    }
  }

  async function runImport() {
    try {
      const res = await importMutation.mutateAsync({ packId: pack.id, data: { format, content, dryRun: false } });
      setLastImport(res);
      setChecked(null);
      setContent('');
      setFileName(null);
      toast.success(
        `Imported ${res.created} question${res.created === 1 ? '' : 's'}${res.duplicates ? ` (${res.duplicates} duplicates skipped)` : ''}.`,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getAdminListPackQuestionsQueryKey(pack.id) }),
        queryClient.invalidateQueries({ queryKey: getAdminGetPackQueryKey(pack.id) }),
        queryClient.invalidateQueries({ queryKey: getAdminListPacksQueryKey() }),
      ]);
    } catch (error) {
      throw new Error(contentErrorMessage(error));
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <Panel
          title="Import questions"
          description="Paste CSV or JSON, or pick a file. Validate first (dry run), fix the reported rows, then import. Questions whose text already exists in this pack are skipped."
        >
          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Format" className="inline-flex rounded-pill bg-surface-alt p-0.5">
              {(['csv', 'json'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={format === f}
                  onClick={() => setFormat(f)}
                  className={cn(
                    'h-7 rounded-pill px-3 text-xs font-semibold uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    format === f ? 'bg-primary text-on-dark' : 'text-text-muted hover:text-text',
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
            <input
              ref={fileInput}
              id={fileId}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void readFile(file);
                e.target.value = '';
              }}
            />
            <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
              <FileUp aria-hidden />
              Choose file…
            </Button>
            {fileName ? <span className="truncate text-sm text-text-muted">{fileName}</span> : null}
            {content ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ml-auto"
                onClick={() => {
                  setContent('');
                  setFileName(null);
                  setChecked(null);
                  importMutation.reset();
                }}
              >
                Clear
              </Button>
            ) : null}
          </div>
          <Textarea
            aria-label="File content"
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setFileName(null);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              const file = e.dataTransfer.files?.[0];
              if (file) {
                e.preventDefault();
                void readFile(file);
              }
            }}
            rows={12}
            spellCheck={false}
            placeholder={format === 'csv' ? CSV_SAMPLE : JSON_SAMPLE}
            className="font-mono text-xs"
          />
          {tooBig ? <InlineError message="Content is over 2 MB — split it into smaller files." /> : null}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {content && !upToDate && checked ? (
              <span className="mr-auto text-xs text-sun-text">Content changed — validate again.</span>
            ) : null}
            <Button type="button" variant="outline" onClick={dryRun} disabled={!content.trim() || tooBig || importMutation.isPending}>
              {importMutation.isPending && !canImport ? <Loader2 className="animate-spin" aria-hidden /> : <CircleCheck aria-hidden />}
              Validate (dry run)
            </Button>
            <ConfirmDialog
              trigger={
                <Button type="button" disabled={!canImport || importMutation.isPending}>
                  <Upload aria-hidden />
                  Import
                </Button>
              }
              destructive={false}
              title={`Import ${result ? result.valid - result.duplicates : 0} questions into "${pack.name.en}"?`}
              description={
                result?.duplicates ? `${result.duplicates} duplicate(s) will be skipped.` : 'New questions are active right away.'
              }
              confirmLabel="Import"
              onConfirm={runImport}
            />
          </div>
          {importMutation.error && !errorResult ? <InlineError message={contentErrorMessage(importMutation.error)} /> : null}
        </Panel>

        {result || errorResult || lastImport ? (
          <Panel title={lastImport ? 'Import finished' : result?.dryRun ? 'Dry run result' : 'Import rejected'}>
            {(() => {
              const r = lastImport ?? result ?? errorResult!;
              return (
                <div className="grid gap-3 sm:grid-cols-4">
                  <StatCard label="Rows" value={<Num value={r.total} />} />
                  <StatCard label="Valid" value={<Num value={r.valid} />} accent="accent" />
                  <StatCard label="Duplicates" value={<Num value={r.duplicates} />} accent="sun" hint="Already in the pack" />
                  {lastImport ? (
                    <StatCard label="Created" value={<Num value={r.created} />} accent="sky" />
                  ) : (
                    <StatCard
                      label="Errors"
                      value={<Num value={r.errors.length} />}
                      accent="pink"
                      hint={`${new Set(r.errors.map((e) => e.row)).size} row(s)`}
                    />
                  )}
                </div>
              );
            })()}
            {shownErrors.length && !lastImport ? (
              <div className="max-h-96 overflow-auto rounded-card border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-16 px-4 text-xs uppercase">Row</TableHead>
                      <TableHead className="px-4 text-xs uppercase">Field</TableHead>
                      <TableHead className="px-4 text-xs uppercase">Problem</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shownErrors.map((e, i) => (
                      <TableRow key={`${e.row}-${e.path}-${i}`}>
                        <TableCell className="px-4 tabular-nums">{e.row}</TableCell>
                        <TableCell className="px-4 font-mono text-xs">{e.path || '—'}</TableCell>
                        <TableCell className="px-4 whitespace-normal text-danger">{e.message}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : null}
            {result && !result.errors.length && result.valid - result.duplicates === 0 ? (
              <p className="text-sm text-text-muted">Nothing new to import — every row already exists in this pack.</p>
            ) : null}
          </Panel>
        ) : null}
      </div>

      <aside className="flex flex-col gap-6">
        <Panel title="Export" description="Download every question of this pack (active and inactive).">
          <div className="flex flex-wrap gap-2">
            {(['json', 'csv'] as const).map((f) => (
              <Button key={f} variant="outline" onClick={() => exportMutation.mutate(f)} disabled={exportMutation.isPending}>
                {exportMutation.isPending && exportMutation.variables === f ? (
                  <Loader2 className="animate-spin" aria-hidden />
                ) : (
                  <Download aria-hidden />
                )}
                {f.toUpperCase()}
              </Button>
            ))}
          </div>
        </Panel>
        <Panel title="Format">
          <div className="flex flex-col gap-3 text-sm">
            <p>
              <span className="font-semibold">CSV</span> columns:{' '}
              <code className="font-mono text-xs">type, text_en, text_bs, options, isAnonymous, minMembers, ageRating, weight, tone</code>{' '}
              (optional <code className="font-mono text-xs">allowSelf</code>, <code className="font-mono text-xs">tags</code> separated by{' '}
              <code className="font-mono text-xs">;</code>). <code className="font-mono text-xs">options</code> is a JSON array. Row 1 is
              the first line after the header.
            </p>
            <p>
              <span className="font-semibold">Tone</span>: <code className="font-mono text-xs">MILD</code>,{' '}
              <code className="font-mono text-xs">NORMAL</code> or <code className="font-mono text-xs">SPICY</code> — the last CSV column /
              a <code className="font-mono text-xs">tone</code> field in JSON. Missing or empty = <code className="font-mono text-xs">NORMAL</code>.
            </p>
            <p>
              <span className="font-semibold">JSON</span>: an array of questions like{' '}
              <code className="font-mono text-xs">content/packs/*.json</code>, or a whole pack file with a{' '}
              <code className="font-mono text-xs">questions</code> array.
            </p>
            <p className="text-text-muted">
              Placeholders: <code className="font-mono">{'{A}'}</code> <code className="font-mono">{'{B}'}</code> for 1 vs 1,{' '}
              <code className="font-mono">{'{X}'}</code> for Predict. Teams need exactly 2 team options and 4+ members.
            </p>
            <p className="text-text-muted">
              <span className="font-semibold text-text">Written answer</span>: type <code className="font-mono text-xs">WRITE</code>, no
              options (leave the CSV <code className="font-mono text-xs">options</code> column empty / omit{' '}
              <code className="font-mono text-xs">options</code> in JSON).
              {pack.mode === 'QUICK' ? (
                <span className="text-danger"> This is a quick game pack — WRITE rows are rejected here.</span>
              ) : (
                <> Not allowed in quick game (QUICK) packs.</>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFormat('csv');
                  setContent(pack.mode === 'QUICK' ? CSV_SAMPLE.split('\n').filter((l) => !l.startsWith('WRITE,')).join('\n') : CSV_SAMPLE);
                  setFileName(null);
                }}
              >
                Insert CSV sample
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFormat('json');
                  setContent(JSON_SAMPLE);
                  setFileName(null);
                }}
              >
                Insert JSON sample
              </Button>
            </div>
          </div>
        </Panel>
      </aside>
    </div>
  );
}
