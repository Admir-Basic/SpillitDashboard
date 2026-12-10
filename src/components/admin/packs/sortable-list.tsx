'use client';

import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = items.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

/**
 * Vertical list reorderable by drag & drop (native HTML5 DnD) or the ↑/↓ buttons (keyboard friendly).
 * Controlled: `onReorder` gets the new array.
 */
export function SortableList<T>({
  items,
  getId,
  onReorder,
  renderItem,
  disabled,
  className,
}: {
  items: T[];
  getId: (item: T) => string;
  onReorder: (items: T[]) => void;
  renderItem: (item: T, index: number) => ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  return (
    <ol className={cn('flex flex-col gap-1.5', className)}>
      {items.map((item, index) => {
        const id = getId(item);
        const isDragging = dragIndex === index;
        const isOver = overIndex === index && dragIndex !== null && dragIndex !== index;
        return (
          <li
            key={id}
            draggable={!disabled}
            onDragStart={(e) => {
              setDragIndex(index);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', id);
            }}
            onDragOver={(e) => {
              if (dragIndex === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (overIndex !== index) setOverIndex(index);
            }}
            onDragLeave={() => setOverIndex((current) => (current === index ? null : current))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIndex !== null) onReorder(moveItem(items, dragIndex, index));
              setDragIndex(null);
              setOverIndex(null);
            }}
            onDragEnd={() => {
              setDragIndex(null);
              setOverIndex(null);
            }}
            className={cn(
              'flex items-center gap-2 rounded-input border border-border bg-surface-alt/50 px-2 py-1.5 transition-colors',
              isDragging && 'opacity-50',
              isOver && 'border-primary bg-primary-soft',
            )}
          >
            <GripVertical className={cn('size-4 shrink-0 text-text-muted', disabled ? 'opacity-30' : 'cursor-grab')} aria-hidden />
            <span className="w-6 shrink-0 text-right text-xs text-text-muted tabular-nums">{index + 1}</span>
            <div className="min-w-0 flex-1">{renderItem(item, index)}</div>
            <div className="flex shrink-0 items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Move up"
                disabled={disabled || index === 0}
                onClick={() => onReorder(moveItem(items, index, index - 1))}
              >
                <ArrowUp />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Move down"
                disabled={disabled || index === items.length - 1}
                onClick={() => onReorder(moveItem(items, index, index + 1))}
              >
                <ArrowDown />
              </Button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
