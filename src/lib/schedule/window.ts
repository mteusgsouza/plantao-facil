import { addDays, addMonths, startOfDay, startOfMonth, startOfYear, subDays, subMonths } from 'date-fns';

/** Período aberto na tela: [from, to). */
export interface ShownRange {
  from: Date;
  to: Date;
}

/** Início da janela de geração: começo do mês anterior ao de `now`. */
export const windowStart = (now: Date): Date => startOfMonth(subMonths(now, 1));

/** Fim da janela padrão: hoje + 4 meses. */
export const windowEnd = (now: Date): Date => addMonths(startOfDay(now), 4);

/**
 * Janela [from, to) de geração dos plantões de uma regra: do mês anterior até max(hoje, âncora) + 4 meses. `shown`
 * amplia a janela até o período aberto na tela (A-12); nunca encolhe.
 */
export function generationWindow(
  anchorStart: string,
  now: Date,
  shown: Partial<ShownRange> = {},
): { from: Date; to: Date } {
  const anchorEnd = addMonths(new Date(anchorStart), 4);
  const from = windowStart(now);
  return {
    from: shown.from && shown.from < from ? shown.from : from,
    to: new Date(Math.max(anchorEnd.getTime(), windowEnd(now).getTime(), shown.to?.getTime() ?? 0)),
  };
}

/** Folga antes de 1º de janeiro: a grade de janeiro mostra até 6 dias de dezembro. */
const GRID_DAYS = 7;

/**
 * Desde quando buscar no banco para mostrar `from`. Dentro da janela padrão, o começo dela; antes disso, o ano inteiro
 * de `from`, para voltar mês a mês sem uma busca por mês.
 */
export function fetchStart(from: Date, now: Date): Date {
  const start = windowStart(now);
  if (from >= start) return start;
  return subDays(startOfYear(addDays(from, GRID_DAYS)), GRID_DAYS);
}
