'use client';

import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { OptionCard } from '@/components/common/OptionCard';
import { WeekdayPicker } from './PatternPicker';
import { collisionText, type PhaseCard } from './wizardCollisions';

export interface StepDaysProps extends ComponentProps<'div'> {
  /** 'weekdays' mostra o seletor de dias; qualquer escala de ciclo mostra as turmas. */
  mode: 'weekdays' | 'cycle';
  weekdays: number[];
  onToggleWeekday: (day: number) => void;
  phaseCards: PhaseCard[];
  phase: number | null;
  onPhase: (i: number) => void;
}

/** Passo de ajuste: dias fixos da semana ou escolha da turma do ciclo. */
export function StepDays({
  mode,
  weekdays,
  onToggleWeekday,
  phaseCards,
  phase,
  onPhase,
  className,
  ...props
}: StepDaysProps) {
  return (
    <div data-slot="step-days" {...props} className={cn('space-y-4', className)}>
      {mode === 'weekdays' ? (
        <WeekdayPicker value={weekdays} onToggle={onToggleWeekday} />
      ) : (
        <TurmaPicker cards={phaseCards} phase={phase} onPhase={onPhase} />
      )}
    </div>
  );
}

function TurmaPicker({
  cards,
  phase,
  onPhase,
}: {
  cards: PhaseCard[];
  phase: number | null;
  onPhase: (i: number) => void;
}) {
  return (
    <>
      <p className="text-sm text-muted-foreground">Em quais dias você está trabalhando? Escolha a sua turma.</p>
      <div role="radiogroup" aria-label="Turma" className="grid gap-2">
        {cards.map((c) => (
          <OptionCard key={c.i} selected={phase === c.i} onSelect={() => onPhase(c.i)}>
            <span className="font-display text-lg font-bold">Turma {String.fromCharCode(65 + c.i)}</span>
            <span className="text-sm num">{c.days.join(' · ')}</span>
            {c.mates.length > 0 ? (
              <span className="text-xs text-muted-foreground">com {c.mates.join(', ')}</span>
            ) : null}
            {c.clash ? <span className="text-xs text-critical-fg">{collisionText(c.clash)}</span> : null}
          </OptionCard>
        ))}
      </div>
    </>
  );
}
