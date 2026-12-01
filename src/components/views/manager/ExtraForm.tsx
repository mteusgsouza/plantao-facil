'use client';

import { Moon, Sun } from 'lucide-react';
import type { ComponentProps } from 'react';
import { LevelBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Group, Period, StaffingLevel } from '@/lib/types';
import { PERIOD_LABEL, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface ExtraFormValues {
  date: string;
  setDate: (v: string) => void;
  period: Period;
  setPeriod: (v: Period) => void;
  slots: number;
  setSlots: (fn: number | ((s: number) => number)) => void;
  note: string;
  setNote: (v: string) => void;
}

export interface ExtraFormProps extends Omit<ComponentProps<'section'>, 'children'> {
  group: Group;
  values: ExtraFormValues;
  /** Lotação do turno escolhido; `null` se a data for inválida. */
  staffing: { count: number; min: number } | null;
  after: number;
  afterLevel: StaffingLevel;
}

function SlotsField({ slots, setSlots }: Pick<ExtraFormValues, 'slots' | 'setSlots'>) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="extra-slots">Vagas</Label>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="size-11"
          aria-label="Menos uma vaga"
          onClick={() => setSlots((s) => Math.max(1, s - 1))}
        >
          −
        </Button>
        <Input
          id="extra-slots"
          type="number"
          min={1}
          max={10}
          className="h-11 w-16 text-center num"
          value={slots}
          onChange={(e) => setSlots(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
        />
        <Button
          type="button"
          variant="outline"
          className="size-11"
          aria-label="Mais uma vaga"
          onClick={() => setSlots((s) => Math.min(10, s + 1))}
        >
          +
        </Button>
      </div>
    </div>
  );
}

function PeriodField({ group, period, setPeriod }: { group: Group } & Pick<ExtraFormValues, 'period' | 'setPeriod'>) {
  return (
    <div className="space-y-1.5">
      <Label id="extra-period-label">Turno</Label>
      <div role="radiogroup" aria-labelledby="extra-period-label" className="grid grid-cols-2 gap-2">
        {(['day', 'night'] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={period === p}
            data-state={period === p ? 'checked' : 'unchecked'}
            onClick={() => setPeriod(p)}
            className={cn(
              'flex h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring',
              period === p ? TONES[p].soft : 'bg-background text-muted-foreground hover:bg-muted',
            )}
          >
            {p === 'day' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            {PERIOD_LABEL[p]}
            <span className="text-xs num opacity-80">{p === 'day' ? group.dayStart : group.nightStart}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Formulário do extra: dia, vagas, turno, observação e a lotação resultante. */
export function ExtraForm({ group, values, staffing, after, afterLevel, className, ...props }: ExtraFormProps) {
  return (
    <section data-slot="extra-form" {...props} className={cn('space-y-4 rounded-xl border bg-card p-4', className)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="extra-date">Dia</Label>
          <Input
            id="extra-date"
            type="date"
            className="h-11 num"
            value={values.date}
            onChange={(e) => values.setDate(e.target.value)}
          />
        </div>
        <SlotsField slots={values.slots} setSlots={values.setSlots} />
      </div>
      <PeriodField group={group} period={values.period} setPeriod={values.setPeriod} />
      <div className="space-y-1.5">
        <Label htmlFor="extra-note">Observação (opcional)</Label>
        <Textarea
          id="extra-note"
          rows={2}
          value={values.note}
          onChange={(e) => values.setNote(e.target.value)}
          placeholder="Ex.: cobertura de licença"
        />
      </div>
      {staffing ? (
        <p className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm">
          <span>
            Turno terá{' '}
            <b className="num">
              {staffing.count}/{staffing.min}
            </b>
          </span>
          <span aria-hidden>→</span>
          <span>
            com extras{' '}
            <b className="num">
              {after}/{staffing.min}
            </b>
          </span>
          <LevelBadge level={afterLevel} />
        </p>
      ) : null}
    </section>
  );
}
