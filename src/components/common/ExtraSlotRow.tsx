import type { ComponentProps } from 'react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { SelectableRow, type SelectableRowProps } from '@/components/common/SelectableRow';
import { DoubleBadge } from '@/components/shift/DoubleInfo';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { formatSlot } from '@/lib/schedule/slots';
import type { SlotNeed } from '@/lib/mock/requestSelectors';
import type { ExtraSlot } from '@/lib/types';
import { LEVEL_TONE } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

/** "Precisa de gente · 2/3" (abaixo do mínimo, na cor do nível) ou "Completo · 3/3". */
export function SlotNeedBadge({
  need,
  ...props
}: Omit<ComponentProps<typeof StatusBadge>, 'tone' | 'children'> & { need: SlotNeed }) {
  return (
    <StatusBadge
      data-need={need.needsPeople ? 'needs-people' : 'complete'}
      tone={need.needsPeople ? LEVEL_TONE[need.level] : 'ok'}
      {...props}
      className={cn('num', props.className)}
    >
      {need.needsPeople ? 'Precisa de gente' : 'Completo'} · {need.count}/{need.min}
    </StatusBadge>
  );
}

interface SlotExtras {
  slot: ExtraSlot;
  need?: SlotNeed;
  /** Emenda de 24h para quem se oferece. */
  double?: boolean;
}

function SlotBadges({ need, double }: Pick<SlotExtras, 'need' | 'double'>) {
  if (!need && !double) return null;
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1.5">
      {need ? <SlotNeedBadge need={need} /> : null}
      {double ? <DoubleBadge hours={24} /> : null}
    </span>
  );
}

export type ExtraSlotRowProps = Omit<SelectableRowProps, 'title' | 'subtitle' | 'meta' | 'media' | 'slot'> & SlotExtras;

/** Turno (dia + período) selecionável: chip, "qui, 03/12 · Diurno", necessidade do turno e emenda de 24h. */
export function ExtraSlotRow({ slot, need, double, ...props }: ExtraSlotRowProps) {
  return (
    <SelectableRow
      data-slot="extra-slot-row"
      data-needs-people={need?.needsPeople ? '' : undefined}
      media={<ShiftChip period={slot.period} label="icon" />}
      title={formatSlot(slot)}
      subtitle={<SlotBadges need={need} double={double} />}
      {...props}
    />
  );
}

export interface ExtraSlotLineProps extends Omit<ComponentProps<'div'>, 'children' | 'slot'>, SlotExtras {
  /** Aprovado pelo gerente: realça a linha. */
  approved?: boolean;
}

/** Turno somente leitura (histórico e cartões): mesmo conteúdo da linha selecionável. */
export function ExtraSlotLine({ slot, need, double, approved, className, ...props }: ExtraSlotLineProps) {
  return (
    <div
      data-slot="extra-slot-line"
      data-approved={approved ? '' : undefined}
      {...props}
      className={cn(
        'flex items-start gap-2.5 rounded-lg border bg-background px-2.5 py-2 text-sm data-[approved]:border-ok-border data-[approved]:bg-ok-soft',
        className,
      )}
    >
      <ShiftChip period={slot.period} label="icon" className="mt-0.5" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{formatSlot(slot)}</span>
        <SlotBadges need={need} double={double} />
      </span>
    </div>
  );
}
