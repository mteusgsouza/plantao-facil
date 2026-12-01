'use client';

import { Clock, Moon, Sun } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export type PresetId = '12x36' | '24x72' | '12x60' | 'custom';
export interface PatternValue { preset: PresetId; customWork: number; customRest: number }

export const PRESETS: { id: Exclude<PresetId, 'custom'>; duty: number; rest: number; hint: string }[] = [
  { id: '12x36', duty: 12, rest: 36, hint: '12 h de plantão, 36 h de folga' },
  { id: '24x72', duty: 24, rest: 72, hint: '24 h de plantão, 72 h de folga' },
  { id: '12x60', duty: 12, rest: 60, hint: '12 h de plantão, 60 h de folga' },
];

/** duty/cycle/label a partir da seleção. Ex.: 12x36 => duty 12, cycle 48. */
export function resolvePattern(v: PatternValue) {
  if (v.preset === 'custom') {
    const duty = Math.max(1, Math.round(v.customWork || 0));
    const rest = Math.max(0, Math.round(v.customRest || 0));
    return { dutyHours: duty, cycleHours: duty + rest, label: `${duty}x${rest}` };
  }
  const p = PRESETS.find((x) => x.id === v.preset)!;
  return { dutyHours: p.duty, cycleHours: p.duty + p.rest, label: p.id };
}

export function OptionCard({ selected, onSelect, children, className }: { selected: boolean; onSelect: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex min-h-[4.5rem] flex-col items-start justify-center gap-0.5 rounded-xl border bg-card p-3 text-left outline-none transition-all focus-visible:ring-3 focus-visible:ring-ring/50',
        selected ? 'border-primary bg-accent ring-2 ring-primary' : 'hover:bg-muted/60',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function PatternPicker({ value, onChange }: { value: PatternValue; onChange: (v: PatternValue) => void }) {
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Padrão da escala" className="grid grid-cols-2 gap-2">
        {PRESETS.map((p) => (
          <OptionCard key={p.id} selected={value.preset === p.id} onSelect={() => onChange({ ...value, preset: p.id })}>
            <span className="font-display num text-xl font-bold">{p.id}</span>
            <span className="text-xs text-muted-foreground">{p.hint}</span>
          </OptionCard>
        ))}
        <OptionCard selected={value.preset === 'custom'} onSelect={() => onChange({ ...value, preset: 'custom' })}>
          <span className="font-display text-xl font-bold">Personalizado</span>
          <span className="text-xs text-muted-foreground">Defina as horas</span>
        </OptionCard>
      </div>
      {value.preset === 'custom' ? (
        <div className="grid grid-cols-2 gap-3 rounded-xl border bg-muted/40 p-3">
          <div className="space-y-1.5">
            <Label htmlFor="work">Horas de trabalho</Label>
            <Input id="work" type="number" inputMode="numeric" min={1} max={48} className="num h-11"
              value={value.customWork || ''} onChange={(e) => onChange({ ...value, customWork: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rest">Horas de folga</Label>
            <Input id="rest" type="number" inputMode="numeric" min={0} max={240} className="num h-11"
              value={value.customRest} onChange={(e) => onChange({ ...value, customRest: Number(e.target.value) })} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export type StartKind = 'day' | 'night' | 'other';
export function StartPicker({ kind, onKind, other, onOther, dayStart, nightStart }: {
  kind: StartKind; onKind: (k: StartKind) => void; other: string; onOther: (v: string) => void; dayStart: string; nightStart: string;
}) {
  const h = (s: string) => s.slice(0, 2) + 'h';
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Turno do primeiro plantão" className="grid grid-cols-3 gap-2">
        <OptionCard selected={kind === 'day'} onSelect={() => onKind('day')} className="items-center text-center">
          <Sun className="size-5 text-day-fg" aria-hidden />
          <span className="text-sm font-semibold">Diurno</span>
          <span className="num text-xs text-muted-foreground">{h(dayStart)}</span>
        </OptionCard>
        <OptionCard selected={kind === 'night'} onSelect={() => onKind('night')} className="items-center text-center">
          <Moon className="size-5 text-night-fg" aria-hidden />
          <span className="text-sm font-semibold">Noturno</span>
          <span className="num text-xs text-muted-foreground">{h(nightStart)}</span>
        </OptionCard>
        <OptionCard selected={kind === 'other'} onSelect={() => onKind('other')} className="items-center text-center">
          <Clock className="size-5 text-muted-foreground" aria-hidden />
          <span className="text-sm font-semibold">Outro</span>
          <span className="text-xs text-muted-foreground">horário</span>
        </OptionCard>
      </div>
      {kind === 'other' ? (
        <div className="space-y-1.5 rounded-xl border bg-muted/40 p-3">
          <Label htmlFor="other-time">Horário de início</Label>
          <Input id="other-time" type="time" value={other} onChange={(e) => onOther(e.target.value)} className="num h-11 max-w-40" />
        </div>
      ) : null}
    </div>
  );
}
