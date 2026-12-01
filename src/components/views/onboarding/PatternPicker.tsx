'use client';

import type { ComponentProps } from 'react';
import { Clock, Moon, Sun } from 'lucide-react';
import { OptionCard } from '@/components/common/OptionCard';
import { FormField } from '@/components/common/FormField';
import { cn } from '@/lib/utils';
import { SCALE_TYPES, WEEK, WEEK_ORDER, type ScaleValue, type StartKind } from './scale';

export interface ScalePickerProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  value: ScaleValue | null;
  onChange: (v: ScaleValue) => void;
}

export function ScalePicker({ value, onChange, className, ...props }: ScalePickerProps) {
  const cur: ScaleValue = value ?? { type: 'even', customWork: 12, customRest: 36 };
  return (
    <div data-slot="scale-picker" {...props} className={cn('space-y-3', className)}>
      <div role="radiogroup" aria-label="Tipo de escala" className="grid gap-2">
        {SCALE_TYPES.map((t) => (
          <OptionCard
            key={t.id}
            selected={!!value && value.type === t.id}
            onSelect={() => onChange({ ...cur, type: t.id })}
          >
            <span className="font-display text-lg leading-tight font-bold">{t.title}</span>
            <span className="text-sm text-muted-foreground">{t.hint}</span>
          </OptionCard>
        ))}
      </div>
      {value?.type === 'custom' ? (
        <div data-slot="scale-picker-custom" className="grid grid-cols-2 gap-3 rounded-xl border bg-muted/40 p-3">
          <FormField
            label="Horas de trabalho"
            classNames={{ input: 'num' }}
            inputProps={{
              type: 'number',
              inputMode: 'numeric',
              min: 1,
              max: 48,
              value: value.customWork || '',
              onChange: (e) => onChange({ ...value, customWork: Number(e.target.value) }),
            }}
          />
          <FormField
            label="Horas de folga"
            classNames={{ input: 'num' }}
            inputProps={{
              type: 'number',
              inputMode: 'numeric',
              min: 0,
              max: 240,
              value: value.customRest,
              onChange: (e) => onChange({ ...value, customRest: Number(e.target.value) }),
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

export interface WeekdayPickerProps extends Omit<ComponentProps<'div'>, 'onToggle'> {
  value: number[];
  onToggle: (day: number) => void;
}

/** Seleção múltipla de dias da semana (0=dom…6=sáb), exibida de seg a dom. */
export function WeekdayPicker({ value, onToggle, className, ...props }: WeekdayPickerProps) {
  return (
    <div
      data-slot="weekday-picker"
      role="group"
      aria-label="Dias da semana"
      {...props}
      className={cn('grid grid-cols-7 gap-1.5', className)}
    >
      {WEEK_ORDER.map((d) => {
        const on = value.includes(d);
        return (
          <button
            key={d}
            data-slot="weekday-picker-day"
            data-selected={on ? '' : undefined}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(d)}
            className={cn(
              'flex h-12 items-center justify-center rounded-xl border text-sm font-semibold capitalize transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              on ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted/60',
            )}
          >
            {WEEK[d]}
          </button>
        );
      })}
    </div>
  );
}

export interface StartPickerProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  kind: StartKind;
  onKind: (k: StartKind) => void;
  other: string;
  onOther: (v: string) => void;
  dayStart: string;
  nightStart: string;
  /** Se informado, mostra o campo de duração em "Outro horário". */
  duration?: number;
  onDuration?: (n: number) => void;
  /** Aviso discreto por turno (ex.: colisão com plantões que a pessoa já tem). */
  hints?: Partial<Record<StartKind, string>>;
}

const hourOf = (s: string) => s.slice(0, 2) + 'h';

export function StartPicker({
  kind,
  onKind,
  other,
  onOther,
  dayStart,
  nightStart,
  duration,
  onDuration,
  hints,
  className,
  ...props
}: StartPickerProps) {
  return (
    <div data-slot="start-picker" {...props} className={cn('space-y-3', className)}>
      <div role="radiogroup" aria-label="Turno" className="grid grid-cols-3 gap-2">
        <OptionCard selected={kind === 'day'} onSelect={() => onKind('day')} className="items-center text-center">
          <Sun className="size-5 text-day-fg" aria-hidden />
          <span className="text-sm font-semibold">Diurno</span>
          <span className="text-xs text-muted-foreground num">
            {hourOf(dayStart)}–{hourOf(nightStart)}
          </span>
          {hints?.day ? <span className="text-[11px] leading-tight text-critical-fg">{hints.day}</span> : null}
        </OptionCard>
        <OptionCard selected={kind === 'night'} onSelect={() => onKind('night')} className="items-center text-center">
          <Moon className="size-5 text-night-fg" aria-hidden />
          <span className="text-sm font-semibold">Noturno</span>
          <span className="text-xs text-muted-foreground num">
            {hourOf(nightStart)}–{hourOf(dayStart)}
          </span>
          {hints?.night ? <span className="text-[11px] leading-tight text-critical-fg">{hints.night}</span> : null}
        </OptionCard>
        <OptionCard selected={kind === 'other'} onSelect={() => onKind('other')} className="items-center text-center">
          <Clock className="size-5 text-muted-foreground" aria-hidden />
          <span className="text-sm font-semibold">Outro</span>
          <span className="text-xs text-muted-foreground">horário</span>
        </OptionCard>
      </div>
      {kind === 'other' ? (
        <div data-slot="start-picker-other" className="flex flex-wrap gap-3 rounded-xl border bg-muted/40 p-3">
          <FormField
            label="Horário de início"
            classNames={{ input: 'w-36 num' }}
            inputProps={{ type: 'time', value: other, onChange: (e) => onOther(e.target.value) }}
          />
          {onDuration ? (
            <FormField
              label="Duração (horas)"
              classNames={{ input: 'w-28 num' }}
              inputProps={{
                type: 'number',
                inputMode: 'numeric',
                min: 1,
                max: 24,
                value: duration || '',
                onChange: (e) => onDuration(Number(e.target.value)),
              }}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
