import { CalendarX } from 'lucide-react';
import type { ComponentProps } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { ShiftCard } from '@/components/shift/ShiftCard';
import { Button } from '@/components/ui/button';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';
import { SwapStepTitle } from './SwapStepTitle';

export interface SwapShiftStepProps extends Omit<ComponentProps<'section'>, 'children'> {
  shift?: Shift;
  myShifts: Shift[];
  paramInvalid: boolean;
  onChoose: (id: string | null) => void;
}

/** Passo 1: escolher o plantão a passar. */
export function SwapShiftStep({ shift, myShifts, paramInvalid, onChoose, className, ...props }: SwapShiftStepProps) {
  return (
    <section data-slot="swap-shift-step" {...props} className={cn(className)}>
      <SwapStepTitle n={1}>Plantão a passar</SwapStepTitle>
      {shift ? (
        <div className="space-y-2">
          <ShiftCard shift={shift} />
          <Button variant="ghost" size="sm" className="min-h-9" onClick={() => onChoose(null)}>
            Escolher outro plantão
          </Button>
        </div>
      ) : myShifts.length === 0 ? (
        <EmptyState
          icon={CalendarX}
          title="Nenhum plantão futuro"
          description="Você não tem plantões disponíveis para passar."
        />
      ) : (
        <div className="space-y-2">
          {paramInvalid ? (
            <p className="rounded-lg border border-warn-border bg-warn-soft p-2 text-sm text-warn-fg">
              Esse plantão não pode ser trocado. Escolha outro abaixo.
            </p>
          ) : null}
          {myShifts.slice(0, 12).map((s) => (
            <button
              key={s.id}
              type="button"
              className="block w-full rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => onChoose(s.id)}
            >
              <ShiftCard shift={s} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
