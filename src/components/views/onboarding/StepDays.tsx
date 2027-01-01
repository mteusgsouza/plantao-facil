'use client';

import type { ComponentProps } from 'react';
import { format } from 'date-fns';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OptionCard } from '@/components/common/OptionCard';
import { formatHour, weekdayAbbr } from '@/lib/format';
import { atTime } from '@/lib/schedule/generate';
import type { NextShiftOption } from '@/lib/schedule/nextShift';
import { WeekdayPicker } from './PatternPicker';
import { collisionText, type OptionExtra } from './wizardCollisions';

export interface StepDaysProps extends ComponentProps<'div'> {
  /** 'weekdays' mostra o seletor de dias; 'cycle' mostra as datas possíveis do próximo plantão. */
  mode: 'weekdays' | 'cycle';
  /** 12x36 (dia sim, dia não): pergunta simples "hoje ou amanhã?". */
  alternate: boolean;
  /** O plantão de hoje já passou: "hoje" não está entre as opções. */
  todayOver?: boolean;
  weekdays: number[];
  onToggleWeekday: (day: number) => void;
  options: NextShiftOption[];
  extras: OptionExtra[];
  /** 'HH:mm' do início do plantão. */
  startTime: string | null;
  /** Mostra o horário nos cartões (turno que não é o diurno padrão). */
  showTime: boolean;
  /** Início (ISO) escolhido. */
  selected: string | null;
  onPick: (anchorIso: string) => void;
}

const shortDay = (d: Date, withTime = false) =>
  `${weekdayAbbr(d)} ${format(d, 'dd')}${withTime ? ` às ${formatHour(d)}` : ''}`;

interface CardProps {
  option: NextShiftOption;
  extra: OptionExtra | undefined;
  alternate: boolean;
  time: string | null;
}

function cardTitle({ option, alternate, time }: Omit<CardProps, 'extra'>) {
  const base = alternate ? option.label.replace(', ', ' · ') : option.label;
  return time && !option.ongoing ? `${base} às ${time}` : base;
}

function cardSummary({ option, alternate }: Pick<CardProps, 'option' | 'alternate'>) {
  // Escala em que o horário muda a cada plantão (12x48): o dia sozinho não diria quando começa.
  const moves = option.followUps.some((d) => formatHour(d) !== formatHour(option.anchorStart));
  const ups = option.followUps.slice(0, alternate || moves ? 2 : 3).map((d) => shortDay(d, moves));
  return alternate ? `e ${ups.join(', ')}…` : `Depois: ${ups.join(', ')}…`;
}

function NextShiftCard({ card, selected, onSelect }: { card: CardProps; selected: boolean; onSelect: () => void }) {
  const { option, extra } = card;
  return (
    <OptionCard selected={selected} onSelect={onSelect} data-ongoing={option.ongoing ? '' : undefined}>
      <span className="font-display text-lg font-bold num">{cardTitle(card)}</span>
      <span className="text-sm text-muted-foreground num">{cardSummary(card)}</span>
      {extra && extra.mates.length > 0 ? (
        <span className="text-xs text-muted-foreground">com {extra.mates.join(', ')}</span>
      ) : null}
      {extra?.doubleNote ? (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Info className="size-3 shrink-0" aria-hidden />
          {extra.doubleNote}
        </span>
      ) : null}
      {extra?.clash ? <span className="text-xs text-critical-fg">{collisionText(extra.clash)}</span> : null}
    </OptionCard>
  );
}

/** Passo de ajuste: dias fixos da semana ou data do próximo plantão (âncora do ciclo). */
export function StepDays({
  mode,
  alternate,
  todayOver = false,
  weekdays,
  onToggleWeekday,
  options,
  extras,
  startTime,
  showTime,
  selected,
  onPick,
  className,
  ...props
}: StepDaysProps) {
  const time = showTime && startTime ? formatHour(atTime(new Date(), startTime)) : null;
  return (
    <div data-slot="step-days" {...props} className={cn('space-y-4', className)}>
      {mode === 'weekdays' ? (
        <WeekdayPicker value={weekdays} onToggle={onToggleWeekday} />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {alternate
              ? 'Escolha um dia em que você trabalha: a escala segue dia sim, dia não.'
              : 'Ele cai num destes dias.'}
            {alternate && todayOver ? ' Se você trabalhou hoje, é depois de amanhã.' : ''}
          </p>
          <div role="radiogroup" aria-label="Próximo plantão" className="grid gap-2">
            {options.map((option, i) => {
              const iso = option.anchorStart.toISOString();
              const card = { option, extra: extras[i], alternate, time };
              return <NextShiftCard key={iso} card={card} selected={selected === iso} onSelect={() => onPick(iso)} />;
            })}
          </div>
        </>
      )}
    </div>
  );
}
