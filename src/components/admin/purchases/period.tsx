'use client';

import { useId, useMemo, useState } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isoDay, OptionSelect } from './shared';

/** Period filter shared by all purchase tabs: inclusive UTC days (`from`/`to` = `YYYY-MM-DD`). */
export type Period = { from: string; to: string };

const PRESETS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: '180', label: 'Last 180 days' },
  { value: '365', label: 'Last 365 days' },
  { value: 'custom', label: 'Custom range' },
] as const;

type Preset = (typeof PRESETS)[number]['value'];

function presetPeriod(days: number): Period {
  const to = new Date();
  const from = new Date(to.getTime() - (days - 1) * 24 * 3600 * 1000);
  return { from: isoDay(from), to: isoDay(to) };
}

export function usePeriod(initialDays = 30) {
  const [preset, setPreset] = useState<Preset>(String(initialDays) as Preset);
  const [custom, setCustom] = useState<Period>(() => presetPeriod(initialDays));
  const period = useMemo<Period>(() => {
    if (preset !== 'custom') return presetPeriod(Number(preset));
    // Keep the range valid even while the admin is still typing.
    return custom.from <= custom.to ? custom : { from: custom.to, to: custom.from };
  }, [preset, custom]);
  return { preset, setPreset, custom, setCustom, period };
}

export function PeriodControls({ state }: { state: ReturnType<typeof usePeriod> }) {
  const fromId = useId();
  const toId = useId();
  const { preset, setPreset, custom, setCustom } = state;
  const today = isoDay(new Date());

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-text-muted">Period (UTC)</Label>
        <OptionSelect
          ariaLabel="Period"
          value={preset}
          options={PRESETS.map((p) => ({ value: p.value, label: p.label }))}
          onChange={(value) => {
            if (value === 'custom') setCustom(state.period);
            setPreset(value as Preset);
          }}
          className="w-40"
        />
      </div>
      {preset === 'custom' ? (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={fromId} className="text-xs text-text-muted">
              From
            </Label>
            <Input
              id={fromId}
              type="date"
              value={custom.from}
              max={today}
              onChange={(e) => e.target.value && setCustom((c) => ({ ...c, from: e.target.value }))}
              className="h-8 w-40"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={toId} className="text-xs text-text-muted">
              To
            </Label>
            <Input
              id={toId}
              type="date"
              value={custom.to}
              max={today}
              onChange={(e) => e.target.value && setCustom((c) => ({ ...c, to: e.target.value }))}
              className="h-8 w-40"
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
