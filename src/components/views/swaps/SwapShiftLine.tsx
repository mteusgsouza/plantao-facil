import type { ComponentProps } from 'react';
import { ShiftChip } from '@/components/shift/ShiftChip';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';
import { dayLabel, shiftWhen } from './swap-utils';

export interface SwapShiftLineProps extends ComponentProps<'div'> {
  shift: Shift;
  label?: string;
}

export function SwapShiftLine({ shift, label, className, ...props }: SwapShiftLineProps) {
  return (
    <div
      data-slot="swap-shift-line"
      {...props}
      className={cn('flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2 text-sm', className)}
    >
      <ShiftChip shift={shift} label="icon" />
      <span className="font-medium num">{dayLabel(shift.startsAt)}</span>
      <span className="text-muted-foreground num">{shiftWhen(shift).split(' ').slice(2).join(' ')}</span>
      {label ? <span className="ml-auto text-xs text-muted-foreground">{label}</span> : null}
    </div>
  );
}
