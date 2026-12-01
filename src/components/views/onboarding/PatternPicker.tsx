'use client';

import { Clock, Moon, Sun } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export type ScaleType = 'even' | 'odd' | '12x36' | '24x72' | '12x60' | 'weekdays' | 'custom';
export interface ScaleValue { type: ScaleType; customWork: number; customRest: number }

export const SCALE_TYPES: { id: ScaleType; title: string; hint: string }[] = [
  { id: 'even', title: 'Dias pares', hint: 'Trabalha nos dias pares do mês: 2, 4, 6…' },
  { id: 'odd', title: 'Dias ímpares', hint: 'Trabalha nos dias ímpares do mês: 1, 3, 5…' },
  { id: '12x36', title: '12x36 — dia sim, dia não', hint: '12 h de plantão, 36 h de folga (ciclo de 48 h)' },
  { id: '24x72', title: '24x72', hint: '24 h de plantão, 72 h de folga (ciclo de 96 h)' },
  { id: '12x60', title: '12x60', hint: '12 h de plantão, 60 h de folga (ciclo de 72 h)' },
  { id: 'weekdays', title: 'Dias fixos da semana', hint: 'Ex.: seg, qua, sex' },
  { id: 'custom', title: 'Personalizado', hint: 'Horas de trabalho + horas de folga' },
];

const CYCLES = { '12x36': [12, 36], '24x72': [24, 72], '12x60': [12, 60] } as const;

export const isCycleType = (t: ScaleType) => t === '12x36' || t === '24x72' || t === '12x60' || t === 'custom';

/** Para tipos de ciclo: duração do plantão, ciclo total e rótulo. Ex.: 12x36 => duty 12, cycle 48. */
export function resolveCycle(v: ScaleValue) {
  if (v.type === 'custom') {
    const duty = Math.max(1, Math.round(v.customWork || 0));
    const rest = Math.max(0, Math.round(v.customRest || 0));
    return { dutyHours: duty, cycleHours: duty + rest, label: `${duty}x${rest}` };
  }
  if (v.type in CYCLES) {
    const [d, r] = CYCLES[v.type as keyof typeof CYCLES];
    return { dutyHours: d, cycleHours: d + r, label: v.type };
  }
  return null;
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

export function ScalePicker({ value, onChange }: { value: ScaleValue | null; onChange: (v: ScaleValue) => void }) {
  const cur: ScaleValue = value ?? { type: 'even', customWork: 12, customRest: 36 };
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Tipo de escala" className="grid gap-2">
        {SCALE_TYPES.map((t) => (
          <OptionCard key={t.id} selected={!!value && value.type === t.id} onSelect={() => onChange({ ...cur, type: t.id })}>
            <span className="font-display text-lg font-bold leading-tight">{t.title}</span>
            <span className="text-sm text-muted-foreground">{t.hint}</span>
          </OptionCard>
        ))}
      </div>
      {value?.type === 'custom' ? (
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

const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** Seleção múltipla de dias da semana (0=dom…6=sáb), exibida de seg a dom. */
export function WeekdayPicker({ value, onToggle }: { value: number[]; onToggle: (day: number) => void }) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const toggle = onToggle;
  return (
    <div role="group" aria-label="Dias da semana" className="grid grid-cols-7 gap-1.5">
      {order.map((d) => {
        const on = value.includes(d);
        return (
          <button key={d} type="button" aria-pressed={on} onClick={() => toggle(d)}
            className={cn('flex h-12 items-center justify-center rounded-xl border text-sm font-semibold capitalize outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50',
              on ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted/60')}>
            {WEEK[d]}
          </button>
        );
      })}
    </div>
  );
}

export type StartKind = 'day' | 'night' | 'other';
export function StartPicker({ kind, onKind, other, onOther, dayStart, nightStart, duration, onDuration, hints }: {
  kind: StartKind; onKind: (k: StartKind) => void; other: string; onOther: (v: string) => void; dayStart: string; nightStart: string;
  /** Se informado, mostra o campo de duração em "Outro horário". */
  duration?: number; onDuration?: (n: number) => void;
  /** Aviso discreto por turno (ex.: colisão com plantões que a pessoa já tem). */
  hints?: Partial<Record<StartKind, string>>;
}) {
  const h = (s: string) => s.slice(0, 2) + 'h';
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Turno" className="grid grid-cols-3 gap-2">
        <OptionCard selected={kind === 'day'} onSelect={() => onKind('day')} className="items-center text-center">
          <Sun className="size-5 text-day-fg" aria-hidden />
          <span className="text-sm font-semibold">Diurno</span>
          <span className="num text-xs text-muted-foreground">{h(dayStart)}–{h(nightStart)}</span>
          {hints?.day ? <span className="text-[11px] leading-tight text-critical-fg">{hints.day}</span> : null}
        </OptionCard>
        <OptionCard selected={kind === 'night'} onSelect={() => onKind('night')} className="items-center text-center">
          <Moon className="size-5 text-night-fg" aria-hidden />
          <span className="text-sm font-semibold">Noturno</span>
          <span className="num text-xs text-muted-foreground">{h(nightStart)}–{h(dayStart)}</span>
          {hints?.night ? <span className="text-[11px] leading-tight text-critical-fg">{hints.night}</span> : null}
        </OptionCard>
        <OptionCard selected={kind === 'other'} onSelect={() => onKind('other')} className="items-center text-center">
          <Clock className="size-5 text-muted-foreground" aria-hidden />
          <span className="text-sm font-semibold">Outro</span>
          <span className="text-xs text-muted-foreground">horário</span>
        </OptionCard>
      </div>
      {kind === 'other' ? (
        <div className="flex flex-wrap gap-3 rounded-xl border bg-muted/40 p-3">
          <div className="space-y-1.5">
            <Label htmlFor="other-time">Horário de início</Label>
            <Input id="other-time" type="time" value={other} onChange={(e) => onOther(e.target.value)} className="num h-11 w-36" />
          </div>
          {onDuration ? (
            <div className="space-y-1.5">
              <Label htmlFor="other-dur">Duração (horas)</Label>
              <Input id="other-dur" type="number" inputMode="numeric" min={1} max={24} value={duration || ''}
                onChange={(e) => onDuration(Number(e.target.value))} className="num h-11 w-28" />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
