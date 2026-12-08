import { Moon, Sun, Timer, type LucideProps } from 'lucide-react';
import { isFullDayShift } from '@/lib/schedule/shiftTurn';
import type { Period } from '@/lib/types';

export interface TurnIconProps extends LucideProps {
  shift: { period: Period; startsAt: Date | string; endsAt: Date | string };
}

/** Ícone do turno: sol/lua pelo `period`; plantão de 24h ou mais usa o relógio (não é diurno nem noturno). */
export function TurnIcon({ shift, ...props }: TurnIconProps) {
  const Icon = isFullDayShift(shift) ? Timer : shift.period === 'day' ? Sun : Moon;
  return <Icon data-slot="turn-icon" {...props} />;
}
