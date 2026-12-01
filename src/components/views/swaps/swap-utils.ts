import { format, parseISO } from 'date-fns';
import { formatRange, periodLabel, weekdayAbbr } from '@/lib/format';
import type { Shift } from '@/lib/types';

const toDate = (d: Date | string) => (typeof d === 'string' ? parseISO(d) : d);

/** "qua 03/12" */
export const dayLabel = (d: Date | string) => `${weekdayAbbr(d)} ${format(toDate(d), 'dd/MM')}`;
/** "qua 03/12 19h–07h" */
export const shiftWhen = (s: Pick<Shift, 'startsAt' | 'endsAt'>) =>
  `${dayLabel(s.startsAt)} ${formatRange(s.startsAt, s.endsAt)}`;
/** "qua 03/12 noturno" */
export const shiftDayPeriod = (s: Pick<Shift, 'startsAt' | 'period'>) =>
  `${dayLabel(s.startsAt)} ${periodLabel(s.period).toLowerCase()}`;
