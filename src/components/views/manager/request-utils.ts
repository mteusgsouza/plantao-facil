import { format } from 'date-fns';
import type { Period } from '@/lib/types';

/** Atalho para convocar extra num turno: `/gerente/extra?date=yyyy-MM-dd&period=day|night`. */
export const extraLinkFor = (date: Date | string, period: Period) =>
  `/gerente/extra?date=${format(new Date(date), 'yyyy-MM-dd')}&period=${period}`;
