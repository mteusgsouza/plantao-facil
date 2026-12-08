import type { ComponentProps } from 'react';
import { shiftDurationHours } from '@/lib/schedule/shiftTurn';
import type { GroupColor, Shift } from '@/lib/types';
import { ShiftPairChip } from './ShiftPairChip';

export interface FullDayChipProps extends Omit<ComponentProps<'span'>, 'children'> {
  shift: Pick<Shift, 'period' | 'status' | 'kind' | 'startsAt' | 'endsAt'>;
  colorBy?: 'period' | 'group';
  groupColor?: GroupColor;
  classNames?: Partial<Record<'root' | 'mark' | 'text', string>>;
}

/** Plantão de 24h ou mais na célula/ícone: o mesmo selo compacto "24h" dos plantões emendados (D-03), no lugar de sol/lua. */
export function FullDayChip({ shift, colorBy, groupColor, classNames, ...props }: FullDayChipProps) {
  return (
    <ShiftPairChip
      data-slot="full-day-chip"
      shifts={[shift]}
      compactLabel={`${Math.round(shiftDurationHours(shift))}h`}
      colorBy={colorBy}
      groupColors={groupColor ? [groupColor] : undefined}
      {...props}
      classNames={{ root: classNames?.root, mark: classNames?.mark, label: classNames?.text }}
    />
  );
}
