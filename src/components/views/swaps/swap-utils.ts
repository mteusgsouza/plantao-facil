import { dayLabel, periodLabel } from '@/lib/format';
import type { Shift } from '@/lib/types';

/** "qua 03/12 noturno" */
export const shiftDayPeriod = (s: Pick<Shift, 'startsAt' | 'period'>) =>
  `${dayLabel(s.startsAt)} ${periodLabel(s.period).toLowerCase()}`;
