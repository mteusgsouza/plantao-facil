import type { ComponentProps } from 'react';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { dayLabel } from '@/lib/format';
import { shiftTimeLabel } from '@/lib/schedule/shiftTurn';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface ShiftLineProps extends ComponentProps<'div'> {
  shift: Shift;
  /** Texto à direita (grupo, "seu plantão"…). */
  label?: string;
  classNames?: Partial<Record<'root' | 'day' | 'time' | 'label', string>>;
}

/** Linha compacta de um plantão: chip (ícone), dia, horário e rótulo opcional. */
export function ShiftLine({ shift, label, className, classNames, ...props }: ShiftLineProps) {
  return (
    <div
      data-slot="shift-line"
      data-period={shift.period}
      {...props}
      className={cn(
        'flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2 text-sm',
        classNames?.root,
        className,
      )}
    >
      <ShiftChip shift={shift} label="icon" />
      <span data-slot="shift-line-day" className={cn('font-medium num', classNames?.day)}>
        {dayLabel(shift.startsAt)}
      </span>
      <span data-slot="shift-line-time" className={cn('text-muted-foreground num', classNames?.time)}>
        {shiftTimeLabel(shift)}
      </span>
      {label ? (
        <span data-slot="shift-line-label" className={cn('ml-auto text-xs text-muted-foreground', classNames?.label)}>
          {label}
        </span>
      ) : null}
    </div>
  );
}
