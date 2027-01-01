'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Clock, Moon, Sun } from 'lucide-react';
import { FixHint } from '@/components/common/FixHint';
import { FormField } from '@/components/common/FormField';
import { OptionCard } from '@/components/common/OptionCard';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { periodLabel } from '@/lib/format';
import { dutyPhrase } from '@/lib/schedule/dutyWindow';
import { hhmmLabel, shiftWindow, startPresets } from '@/lib/schedule/startPresets';
import { startTimeFix } from '@/lib/schedule/wizardChecks';
import type { Period } from '@/lib/types';
import { cn } from '@/lib/utils';
import type { StartKind } from './scale';

export interface StartPickerProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  kind: StartKind;
  onKind: (k: StartKind) => void;
  other: string;
  onOther: (v: string) => void;
  dayStart: string;
  nightStart: string;
  /** Se informado, mostra a duração em "Outro horário" (escala sem ciclo fixo). */
  duration?: number;
  onDuration?: (n: number) => void;
  /** Aviso discreto por turno (ex.: horário bate com plantões que a pessoa já tem). */
  hints?: Partial<Record<StartKind, string>>;
  /** Horas do plantão para o resumo "Plantão das 07h30 às 19h30" (padrão: `duration`). */
  summaryHours?: number;
  /** Horas do plantão em Diurno/Noturno (padrão 12; 24 numa escala 24x72): define a janela mostrada nos cartões. */
  kindHours?: number;
}

const DURATIONS = [6, 8, 12, 24];

function KindCard(p: {
  on: boolean;
  onSelect: () => void;
  icon: ReactNode;
  title: string;
  sub: string;
  hint?: string;
}) {
  return (
    <OptionCard selected={p.on} onSelect={p.onSelect} className="items-center text-center">
      {p.icon}
      <span className="text-sm font-semibold">{p.title}</span>
      <span className="text-xs text-muted-foreground num">{p.sub}</span>
      {p.hint ? <span className="text-[11px] leading-tight text-critical-fg">{p.hint}</span> : null}
    </OptionCard>
  );
}

function Summary({ start, hours }: { start: string; hours?: number }) {
  if (!start || !hours) return null;
  return (
    <p data-slot="start-picker-summary" className="text-sm text-muted-foreground num">
      {dutyPhrase(start, hours)}.
    </p>
  );
}

type KindTimeFieldProps = Pick<StartPickerProps, 'other' | 'onOther' | 'summaryHours' | 'dayStart' | 'nightStart'> & {
  kind: Period;
};

/** Diurno/Noturno: já vem com o início do grupo (07h/19h) e dá para ajustar (ex.: 19h30). */
function KindTimeField({ kind, other, onOther, summaryHours, dayStart, nightStart }: KindTimeFieldProps) {
  const fix = startTimeFix(kind, other, { dayStart, nightStart });
  return (
    <div data-slot="start-picker-time" className="space-y-3 rounded-xl border bg-muted/40 p-3">
      <FormField
        label="Começa às"
        hint="Ajuste se o seu horário for outro (ex.: 19h30)."
        classNames={{ input: 'w-36 num' }}
        inputProps={{ type: 'time', value: other, onChange: (e) => onOther(e.target.value) }}
      />
      {fix ? (
        <FixHint actionLabel={`Usar ${hhmmLabel(fix)}`} onAction={() => onOther(fix)}>
          Você marcou {periodLabel(kind)}, mas {hhmmLabel(other)} é {kind === 'night' ? 'de dia' : 'de noite'}. Quis
          dizer {hhmmLabel(fix)}?
        </FixHint>
      ) : (
        <Summary start={other} hours={summaryHours} />
      )}
    </div>
  );
}

function OtherFields({ dayStart, nightStart, other, onOther, duration, onDuration, summaryHours }: StartPickerProps) {
  const hours = summaryHours ?? duration;
  const presets = startPresets(dayStart, nightStart).map((v) => ({ value: v, label: hhmmLabel(v) }));
  return (
    <div data-slot="start-picker-other" className="space-y-3 rounded-xl border bg-muted/40 p-3">
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Começa às</p>
        <SegmentedControl
          variant="chips"
          label="Horário de início"
          value={other}
          onChange={onOther}
          options={presets}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <FormField
          label="Ou digite o horário"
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
      {onDuration ? (
        <SegmentedControl
          variant="chips"
          label="Duração"
          value={String(duration ?? '')}
          onChange={(v) => onDuration(Number(v))}
          options={DURATIONS.map((h) => ({ value: String(h), label: `${h}h` }))}
        />
      ) : null}
      <Summary start={other} hours={hours} />
    </div>
  );
}

/** Turno do plantão: diurno/noturno no horário do grupo ou "Outro horário" (ex.: 07h30 ou 08h, para quem tem outro emprego). */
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
  summaryHours,
  kindHours = 12,
  className,
  ...divProps
}: StartPickerProps) {
  const fields = { kind, onKind, other, onOther, dayStart, nightStart, duration, onDuration, summaryHours };
  return (
    <div data-slot="start-picker" {...divProps} className={cn('space-y-3', className)}>
      <div role="radiogroup" aria-label="Turno" className="grid grid-cols-3 gap-2">
        <KindCard
          on={kind === 'day'}
          onSelect={() => onKind('day')}
          icon={<Sun className="size-5 text-day-fg" aria-hidden />}
          title="Diurno"
          sub={shiftWindow(dayStart, kindHours)}
          hint={hints?.day}
        />
        <KindCard
          on={kind === 'night'}
          onSelect={() => onKind('night')}
          icon={<Moon className="size-5 text-night-fg" aria-hidden />}
          title="Noturno"
          sub={shiftWindow(nightStart, kindHours)}
          hint={hints?.night}
        />
        <KindCard
          on={kind === 'other'}
          onSelect={() => onKind('other')}
          icon={<Clock className="size-5 text-muted-foreground" aria-hidden />}
          title="Outro horário"
          sub="ex.: 07h30, 08h"
        />
      </div>
      {kind === 'other' ? <OtherFields {...fields} /> : null}
      {kind === 'day' || kind === 'night' ? (
        <KindTimeField kind={kind} {...{ other, onOther, summaryHours, dayStart, nightStart }} />
      ) : null}
      {kind !== 'other' && kind !== 'day' && kind !== 'night' ? (
        <p data-slot="start-picker-tip" className="text-sm text-muted-foreground">
          Escolha o turno. Dá para ajustar o horário de início depois (ex.: 19h30); para outra duração, use “Outro
          horário”.
        </p>
      ) : null}
    </div>
  );
}
