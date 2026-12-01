'use client';

import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import type { Group } from '@/lib/types';
import { OptionCard } from '@/components/common/OptionCard';

export interface StepGroupProps extends ComponentProps<'div'> {
  groups: Group[];
  selectedId: string | undefined;
  onPick: (id: string) => void;
}

/** Passo "Em qual grupo você trabalha?" (só aparece quando a pessoa está em mais de um grupo). */
export function StepGroup({ groups, selectedId, onPick, className, ...props }: StepGroupProps) {
  return (
    <div data-slot="step-group" role="radiogroup" aria-label="Grupo" {...props} className={cn('grid gap-2', className)}>
      {groups.map((g) => (
        <OptionCard key={g.id} selected={selectedId === g.id} onSelect={() => onPick(g.id)}>
          <span className="font-semibold">{g.name}</span>
          <span className="text-xs text-muted-foreground num">
            {g.dayStart} / {g.nightStart}
          </span>
        </OptionCard>
      ))}
    </div>
  );
}
