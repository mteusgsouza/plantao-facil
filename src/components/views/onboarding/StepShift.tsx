'use client';

import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import type { Group } from '@/lib/types';
import { StartPicker } from './StartPicker';
import type { ResolvedCycle, StartKind } from './scale';

export interface StepShiftProps extends ComponentProps<'div'> {
  group: Group;
  startKind: StartKind | null;
  onKind: (k: StartKind) => void;
  otherTime: string;
  onOtherTime: (v: string) => void;
  otherDuration: number;
  onOtherDuration: (n: number) => void;
  /** Ciclo resolvido (12x36, 24x72…): a duração vem do ciclo e não é editável. */
  cycle: ResolvedCycle | null;
  hints: Partial<Record<StartKind, string>>;
  invalid: boolean;
}

/** Passo "Qual é o seu turno?". */
export function StepShift({
  group,
  startKind,
  onKind,
  otherTime,
  onOtherTime,
  otherDuration,
  onOtherDuration,
  cycle,
  hints,
  invalid,
  className,
  ...props
}: StepShiftProps) {
  return (
    <div data-slot="step-shift" {...props} className={cn('space-y-4', className)}>
      <StartPicker
        kind={startKind ?? ('none' as StartKind)}
        onKind={(k) => {
          onKind(k);
          // Diurno/Noturno começam no horário do grupo; o campo "Começa às" ajusta (Etapa 5, P-08).
          if (k === 'day') onOtherTime(group.dayStart);
          if (k === 'night') onOtherTime(group.nightStart);
        }}
        other={otherTime}
        onOther={onOtherTime}
        dayStart={group.dayStart}
        nightStart={group.nightStart}
        duration={cycle ? undefined : otherDuration}
        onDuration={cycle ? undefined : onOtherDuration}
        hints={hints}
        summaryHours={cycle ? cycle.dutyHours : startKind === 'other' ? otherDuration : 12}
        kindHours={cycle ? cycle.dutyHours : 12}
      />
      {cycle ? <p className="text-sm text-muted-foreground">Plantão de {cycle.dutyHours} h por ciclo.</p> : null}
      {startKind && invalid ? <p className="text-sm text-critical-fg">Informe valores válidos.</p> : null}
    </div>
  );
}
