import type { ComponentProps } from 'react';
import type { StaffingLevel } from '@/lib/types';
import { LEVEL_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface StaffingDotProps extends Omit<ComponentProps<'span'>, 'children'> {
  level: StaffingLevel;
}

/** Bolinha na cor do nível de lotação (ok / atenção / crítico). */
export function StaffingDot({ level, className, ...props }: StaffingDotProps) {
  return (
    <span
      data-slot="staffing-dot"
      data-level={level}
      aria-hidden
      {...props}
      className={cn('size-1.5 shrink-0 rounded-full', TONES[LEVEL_TONE[level]].dot, className)}
    />
  );
}
