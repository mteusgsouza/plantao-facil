import type { ComponentProps } from 'react';
import { LevelBadge } from '@/components/common/StatusBadge';
import { StaffingDot } from '@/components/staffing/StaffingDot';
import type { StaffingSlot } from '@/lib/mock/selectors';
import { LEVEL_LABEL } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface StaffingCountProps extends Omit<ComponentProps<'span'>, 'children' | 'slot'> {
  slot: StaffingSlot;
  /** Gerente vê o selo com nível ("2/3 · Atenção"); membro vê só bolinha + contagem. */
  manager?: boolean;
}

/** Contagem "escalados/mínimo" de um turno, com a cor do nível de lotação. */
export function StaffingCount({ slot, manager = false, className, ...props }: StaffingCountProps) {
  if (manager) {
    return (
      <LevelBadge level={slot.level} {...props} className={cn('num', className)}>
        {slot.count}/{slot.min} · {LEVEL_LABEL[slot.level]}
      </LevelBadge>
    );
  }
  return (
    <span
      data-slot="staffing-count"
      data-level={slot.level}
      title={`Lotação: ${LEVEL_LABEL[slot.level]}`}
      {...props}
      className={cn('inline-flex items-center gap-1 text-[11px] text-muted-foreground num', className)}
    >
      <StaffingDot level={slot.level} />
      {slot.count}/{slot.min}
    </span>
  );
}
