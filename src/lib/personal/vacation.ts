import { addDays, differenceInCalendarDays, isValid, parseISO } from 'date-fns';
import { isPersonalGroupId } from '../mock/selectors';
import type { MockState, Shift } from '../types';
import { canMarkPersonalDayOff } from './swaps';

/** Férias pessoais (P-09): no máximo este intervalo de uma vez. */
export const VACATION_MAX_DAYS = 120;

export interface VacationRange {
  /** `yyyy-MM-dd` (dia local), inclusivo. */
  from: string;
  /** `yyyy-MM-dd` (dia local), inclusivo. */
  to: string;
  /** Uma escala pessoal; ausente = todas. */
  groupId?: string;
}

export interface VacationPlan {
  /** Plantões ativos que ainda não começaram: viram folga. */
  toMark: Shift[];
  /** Plantões que já são folga no período: dá para desfazer de uma vez. */
  marked: Shift[];
  /** Motivo de não dar para calcular (datas inválidas ou fora do limite). */
  error?: string;
}

const day = (s: string) => parseISO(s);

/** Valida o intervalo: datas reais, início ≤ fim e no máximo `VACATION_MAX_DAYS` dias. */
export function vacationRangeError(range: VacationRange): string | undefined {
  const from = day(range.from);
  const to = day(range.to);
  if (!range.from || !range.to || !isValid(from) || !isValid(to)) return 'Escolha o primeiro e o último dia.';
  const span = differenceInCalendarDays(to, from);
  if (span < 0) return 'O último dia vem antes do primeiro.';
  if (span >= VACATION_MAX_DAYS) return `Escolha no máximo ${VACATION_MAX_DAYS} dias de uma vez.`;
  return undefined;
}

/**
 * Férias = folga direta (P-09) em todos os plantões de regra da escala pessoal que COMEÇAM no intervalo de dias.
 * Só plantões da pessoa e de escala pessoal; o que já começou fica de fora (falta/atestado cobre).
 */
export function vacationPlan(state: MockState, userId: string, range: VacationRange, now: Date): VacationPlan {
  const error = vacationRangeError(range);
  if (error) return { toMark: [], marked: [], error };
  const from = day(range.from).getTime();
  const to = addDays(day(range.to), 1).getTime();
  const inRange = state.shifts
    .filter((s) => {
      const t = new Date(s.startsAt).getTime();
      return (
        s.assignedUserId === userId &&
        t >= from &&
        t < to &&
        (range.groupId ? s.groupId === range.groupId : isPersonalGroupId(state, s.groupId))
      );
    })
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return {
    toMark: inRange.filter((s) => canMarkPersonalDayOff(s, now)),
    marked: inRange.filter((s) => s.kind === 'regular' && s.status === 'day_off'),
  };
}
