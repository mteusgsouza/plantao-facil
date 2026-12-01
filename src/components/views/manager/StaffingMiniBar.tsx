import { Moon, Sun } from 'lucide-react';
import type { ComponentProps } from 'react';
import type { StaffingSlot } from '@/lib/mock/selectors';
import type { Period } from '@/lib/types';
import { LEVEL_TONE, PERIOD_LABEL, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface StaffingMiniBarProps extends ComponentProps<'div'> {
  period: Period;
  staffing: StaffingSlot;
}

/** Barra de lotação de um turno dentro da célula do calendário. */
export function StaffingMiniBar({ period, staffing: slot, className, ...props }: StaffingMiniBarProps) {
  const Icon = period === 'day' ? Sun : Moon;
  const pct = slot.min ? Math.min(100, Math.round((slot.count / slot.min) * 100)) : 100;
  return (
    <div
      data-slot="staffing-mini-bar"
      data-level={slot.level}
      title={`${PERIOD_LABEL[period]}: ${slot.count}/${slot.min}`}
      {...props}
      className={cn('flex items-center gap-0.5', className)}
    >
      <Icon className="size-2.5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted md:h-2">
        <div
          className={cn('h-full rounded-full', TONES[LEVEL_TONE[slot.level]].dot)}
          style={{ width: `${Math.max(pct, 6)}%` }}
        />
      </div>
      <span className="hidden w-7 text-right text-[10px] text-muted-foreground num md:inline">
        {slot.count}/{slot.min}
      </span>
    </div>
  );
}
