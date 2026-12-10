import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Pretty, syntax-colored JSON (audit log payloads, webhook bodies, config values).
 * Renders plain elements — safe for any value, no HTML injection.
 */
export function JsonView({ value, className, maxHeight = 420 }: { value: unknown; className?: string; maxHeight?: number }) {
  return (
    <pre
      className={cn('overflow-auto rounded-input bg-surface-alt p-4 font-mono text-xs leading-relaxed text-text', className)}
      style={{ maxHeight }}
    >
      <code>{renderValue(value, 0)}</code>
    </pre>
  );
}

const INDENT = '  ';

function renderValue(value: unknown, depth: number): ReactNode {
  if (value === null || value === undefined) return <span className="text-text-muted">null</span>;
  if (typeof value === 'string') return <span className="text-accent-text">{JSON.stringify(value)}</span>;
  if (typeof value === 'number' || typeof value === 'bigint') return <span className="text-sky-text">{String(value)}</span>;
  if (typeof value === 'boolean') return <span className="text-pink-text">{String(value)}</span>;

  const pad = INDENT.repeat(depth + 1);
  const closePad = INDENT.repeat(depth);

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return (
      <>
        {'[\n'}
        {value.map((item, i) => (
          <span key={i}>
            {pad}
            {renderValue(item, depth + 1)}
            {i < value.length - 1 ? ',\n' : '\n'}
          </span>
        ))}
        {closePad}]
      </>
    );
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return '{}';
    return (
      <>
        {'{\n'}
        {entries.map(([key, item], i) => (
          <span key={key}>
            {pad}
            <span className="text-primary-text">{JSON.stringify(key)}</span>
            {': '}
            {renderValue(item, depth + 1)}
            {i < entries.length - 1 ? ',\n' : '\n'}
          </span>
        ))}
        {closePad}
        {'}'}
      </>
    );
  }

  return <span className="text-text-muted">{String(value)}</span>;
}

/**
 * Field-level diff for audit entries (`before` → `after`). Only top-level keys that changed are listed;
 * nested values are shown as JSON.
 */
export function JsonDiff({ before, after, className }: { before: unknown; after: unknown; className?: string }) {
  const a = isPlainObject(before) ? before : {};
  const b = isPlainObject(after) ? after : {};
  const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)])).filter(
    (key) => JSON.stringify(a[key]) !== JSON.stringify(b[key]),
  );

  if (!isPlainObject(before) && !isPlainObject(after)) {
    return (
      <div className={cn('grid gap-3 md:grid-cols-2', className)}>
        <JsonView value={before} />
        <JsonView value={after} />
      </div>
    );
  }

  if (keys.length === 0) return <p className={cn('text-sm text-text-muted', className)}>No changes.</p>;

  return (
    <div className={cn('overflow-hidden rounded-input border border-border', className)}>
      <table className="w-full text-xs">
        <thead className="bg-surface-alt text-left text-text-muted">
          <tr>
            <th className="px-3 py-2 font-medium">Field</th>
            <th className="px-3 py-2 font-medium">Before</th>
            <th className="px-3 py-2 font-medium">After</th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {keys.map((key) => (
            <tr key={key} className="border-t border-border align-top">
              <td className="px-3 py-2 font-sans font-medium text-text">{key}</td>
              <td className="px-3 py-2 break-all text-danger line-through decoration-danger/40">
                {key in a ? inline(a[key]) : <span className="text-text-muted no-underline">—</span>}
              </td>
              <td className="px-3 py-2 break-all text-accent-text">
                {key in b ? inline(b[key]) : <span className="text-text-muted">—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function inline(value: unknown): string {
  return value === undefined ? 'undefined' : JSON.stringify(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
