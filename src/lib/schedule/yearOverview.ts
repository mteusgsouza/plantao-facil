import { eachMonthOfInterval, endOfYear, startOfYear } from 'date-fns';
import { monthlyStats } from '../mock/selectors';
import type { MockState } from '../types';

export interface YearOverview {
  /** Os 12 meses, com os plantões que contam em "Meu mês" (sem folga, falta nem atestado). */
  months: { month: Date; shifts: number }[];
  total: number;
}

/** Plantões da pessoa em cada mês do ano de `year` (visão Ano do calendário, C-12). */
export function yearOverview(
  state: MockState,
  userId: string,
  { year, groupId, now }: { year: Date; groupId?: string; now: Date },
): YearOverview {
  const months = eachMonthOfInterval({ start: startOfYear(year), end: endOfYear(year) }).map((month) => ({
    month,
    shifts: monthlyStats(state, { userId, groupId, month, now }).scheduled,
  }));
  return { months, total: months.reduce((n, m) => n + m.shifts, 0) };
}
