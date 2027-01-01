import { addDays, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';
import { isPersonalGroupId } from '../mock/selectors';
import type { MockState, PersonalVacation, Shift } from '../types';
import { canMarkPersonalDayOff, swapReceivedError } from './swaps';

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

/** Dias que o formulário de férias mostra: o intervalo escolhido, ou só hoje enquanto ele não é válido. */
export const vacationSpan = (range: VacationRange, now: Date): [Date, Date] =>
  vacationRangeError(range) ? [now, now] : [day(range.from), day(range.to)];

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

/** Posição do dia dentro das férias: o calendário arredonda as pontas para a faixa ler como um período só. */
export type VacationEdge = 'single' | 'start' | 'middle' | 'end';

/** Quantos dias tem o período (inclusivo). */
export const vacationDayCount = (v: Pick<PersonalVacation, 'from' | 'to'>): number =>
  differenceInCalendarDays(day(v.to), day(v.from)) + 1;

/** Todos os dias do período (`yyyy-MM-dd`), do primeiro ao último. */
export const vacationDays = (v: Pick<PersonalVacation, 'from' | 'to'>): string[] =>
  Array.from({ length: Math.max(vacationDayCount(v), 0) }, (_, i) => format(addDays(day(v.from), i), 'yyyy-MM-dd'));

/** Fim do último dia de férias marcado (00:00 do dia seguinte), ou `undefined` sem férias. */
export function lastVacationDay(vacations: readonly PersonalVacation[]): Date | undefined {
  const last = vacations
    .map((v) => v.to)
    .sort()
    .at(-1);
  return last ? addDays(day(last), 1) : undefined;
}

/** Férias que cobrem o dia `yyyy-MM-dd`, ou `undefined`. */
export const vacationOnDay = (vacations: readonly PersonalVacation[], dayKey: string): PersonalVacation | undefined =>
  vacations.find((v) => v.from <= dayKey && dayKey <= v.to);

export function vacationEdge(v: Pick<PersonalVacation, 'from' | 'to'>, dayKey: string): VacationEdge {
  if (v.from === v.to) return 'single';
  if (dayKey === v.from) return 'start';
  return dayKey === v.to ? 'end' : 'middle';
}

/** "Férias de 10/12 a 24/12 · 15 dias" (um dia só: "Férias em 10/12 · 1 dia"). */
export function vacationLabel(v: Pick<PersonalVacation, 'from' | 'to'>): string {
  const n = vacationDayCount(v);
  const dm = (s: string) => format(day(s), 'dd/MM');
  const span = v.from === v.to ? `em ${dm(v.from)}` : `de ${dm(v.from)} a ${dm(v.to)}`;
  return `Férias ${span} · ${n} ${n === 1 ? 'dia' : 'dias'}`;
}

/** Férias que valem para a escala escolhida (`groupId` ausente = todas) e se encaixam inteiras no intervalo. */
export function vacationsWithin(
  vacations: readonly PersonalVacation[],
  range: Pick<VacationRange, 'from' | 'to' | 'groupId'>,
): PersonalVacation[] {
  return vacations.filter((v) => v.groupId === range.groupId && v.from >= range.from && v.to <= range.to);
}

/**
 * Férias bloqueiam plantão novo (C-11): extra pessoal ou plantão da troca num dia de férias da mesma escala (ou de
 * férias de todas as escalas). Devolve o aviso, ou nada se o dia está livre. O banco confere o mesmo.
 */
export function vacationBlockError(
  vacations: readonly PersonalVacation[],
  dayKey: string,
  groupId?: string,
): string | undefined {
  if (!dayKey) return undefined;
  const hit = vacations.find((v) => (!v.groupId || v.groupId === groupId) && v.from <= dayKey && dayKey <= v.to);
  return hit ? 'Esse dia está nas suas férias. Desfaça as férias para marcar plantão nele.' : undefined;
}

/** O que falta no diálogo de troca (plantão, dia, mês) e, por último, se o dia da troca cai nas férias. */
export function swapDialogError(input: {
  shift?: Pick<Shift, 'startsAt' | 'groupId'>;
  day: string;
  vacations: readonly PersonalVacation[];
}): string | undefined {
  return (
    swapReceivedError(input.shift, input.day) ?? vacationBlockError(input.vacations, input.day, input.shift?.groupId)
  );
}

export interface VacationChangePlan {
  /** Folgas do período antigo que ficam de fora das novas datas: voltam a ser plantão. */
  off: Shift[];
  /** Plantões das novas datas que ainda não são folga: viram folga. */
  on: Shift[];
  error?: string;
}

/** Alterar as datas de férias já marcadas: o que deixa de ser folga e o que passa a ser (mesma escala). */
export function vacationChangePlan(input: {
  state: MockState;
  userId: string;
  vacation: PersonalVacation;
  range: Pick<VacationRange, 'from' | 'to'>;
  now: Date;
}): VacationChangePlan {
  const { state, userId, vacation, range, now } = input;
  const next = vacationPlan(state, userId, { ...range, groupId: vacation.groupId }, now);
  if (next.error) return { off: [], on: [], error: next.error };
  const old = vacationPlan(state, userId, vacation, now);
  const stays = new Set(next.marked.map((s) => s.id));
  return { off: old.marked.filter((s) => !stays.has(s.id)), on: next.toMark };
}

/**
 * Férias que ficaram com plantão sem folga (ex.: a escala mudou depois de marcar): para cada uma, os plantões que
 * precisam virar folga. Só olha as férias que valem para `groupId` (as dela e as de todas as escalas).
 */
export function vacationGaps(
  state: MockState,
  userId: string,
  groupId: string,
  now: Date,
): { vacation: PersonalVacation; onIds: string[] }[] {
  return state.vacations
    .filter((v) => !v.groupId || v.groupId === groupId)
    .map((vacation) => ({ vacation, onIds: vacationPlan(state, userId, vacation, now).toMark.map((s) => s.id) }))
    .filter((g) => g.onIds.length > 0);
}
