import { addMonths, startOfDay, startOfMonth, subMonths } from 'date-fns';

/** Início da janela de geração: começo do mês anterior ao de `now`. */
export const windowStart = (now: Date): Date => startOfMonth(subMonths(now, 1));

/** Janela [from, to) de geração dos plantões de uma regra: do mês anterior até max(hoje, âncora) + 4 meses. */
export function generationWindow(anchorStart: string, now: Date): { from: Date; to: Date } {
  const anchor = new Date(anchorStart);
  const today = startOfDay(now);
  return {
    from: windowStart(now),
    to: new Date(Math.max(addMonths(anchor, 4).getTime(), addMonths(today, 4).getTime())),
  };
}
