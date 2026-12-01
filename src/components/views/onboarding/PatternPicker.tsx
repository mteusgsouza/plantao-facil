'use client';

import type { ComponentProps } from 'react';
import { OptionCard } from '@/components/common/OptionCard';
import { FormField } from '@/components/common/FormField';
import { cn } from '@/lib/utils';
import { SCALE_TYPES, WEEK, WEEK_ORDER, type ScaleValue } from './scale';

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
