import { endOfMonth, format, parseISO, startOfDay, startOfMonth } from 'date-fns';
import { formatDayShort } from '../format';
import { dutyWindow } from '../schedule/dutyWindow';
import { shiftDurationHours, shiftTimeLabel, shiftWhenLabel } from '../schedule/shiftTurn';
import type { MockState, PersonalContact, PersonalSwap, Shift } from '../types';
import { isPersonalShift } from './contacts';
import type { SlotDraft } from './slot';

export interface PersonalSwapInfo {
  swap: PersonalSwap;
  /** `given`: o plantão que a pessoa passou adiante; `received`: o que ela recebeu em troca. */
  role: 'given' | 'received';
  /** Ausente se a pessoa não foi informada (ou foi apagada depois). */
  contact?: PersonalContact;
}

/** A troca pessoal em que o plantão aparece (passado adiante ou recebido), se houver. */
export function personalSwapOf(state: MockState, shiftId: string): PersonalSwapInfo | undefined {
  const swap = state.personalSwaps.find((s) => s.shiftId === shiftId || s.receivedShiftId === shiftId);
  if (!swap) return undefined;
  return {
    swap,
    role: swap.shiftId === shiftId ? 'given' : 'received',
    contact: state.contacts.find((c) => c.id === swap.contactId),
  };
}

/** Plantões de regra da escala pessoal que ainda aceitam registrar troca ou folga: ativos e dela. */
export const isPersonalWorking = (shift: Shift): boolean => shift.kind === 'regular' && shift.status === 'scheduled';

/** Dá para marcar folga? Só plantão ativo que ainda não começou (a falta cobre o que já começou). */
export const canMarkPersonalDayOff = (shift: Shift, now: Date): boolean =>
  isPersonalWorking(shift) && new Date(shift.startsAt).getTime() > now.getTime();

/** Mês civil (`yyyy-MM`) de um instante ou de um dia `yyyy-MM-dd`. */
const monthOf = (value: string | Date): string => {
  const d = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseISO(value) : new Date(value);
  return format(d, 'yyyy-MM');
};

/** O dia `yyyy-MM-dd` cai no mesmo mês civil do início do plantão? (P-09: o recebido é do mesmo mês do passado.) */
export const isSameSwapMonth = (shift: Pick<Shift, 'startsAt'>, day: string): boolean =>
  monthOf(shift.startsAt) === monthOf(day);

/** Primeiro e último dia (`yyyy-MM-dd`) do mês do plantão: limites do seletor do dia recebido. */
export function swapMonthBounds(shift: Pick<Shift, 'startsAt'>): { min: string; max: string } {
  const d = new Date(shift.startsAt);
  return { min: format(startOfMonth(d), 'yyyy-MM-dd'), max: format(endOfMonth(d), 'yyyy-MM-dd') };
}

/**
 * Plantões que a pessoa pode passar adiante recebendo o dia `day`: os plantões de regra ativos das escalas pessoais
 * dela no mesmo mês, em ordem de data.
 */
export function swappableShiftsInMonth(state: MockState, userId: string, day: string): Shift[] {
  return state.shifts
    .filter(
      (s) =>
        isPersonalShift(state, s) && s.assignedUserId === userId && isPersonalWorking(s) && isSameSwapMonth(s, day),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** O que ainda falta no diálogo de troca, na ordem dos campos (plantão, dia); nada se dá para registrar. */
export function swapReceivedError(shift: Pick<Shift, 'startsAt'> | undefined, day: string): string | undefined {
  if (!shift) return 'Escolha o plantão que você vai trocar.';
  if (!day) return 'Escolha o dia em que você vai pagar o plantão.';
  if (!isSameSwapMonth(shift, day)) return 'O dia de pagar precisa ser no mesmo mês do plantão.';
  return undefined;
}

/**
 * "Trazer um plantão para este dia" (P-09): só em dia em que a pessoa não trabalha em nenhuma escala pessoal (nem
 * pagando outra troca) e com pelo menos um plantão pessoal ativo no mesmo mês para trazer.
 */
export function canRegisterSwapOnDay(state: MockState, userId: string, day: string, dayShifts: Shift[]): boolean {
  const busy = dayShifts.some(
    (s) =>
      isPersonalShift(state, s) && s.assignedUserId === userId && (s.status === 'scheduled' || s.status === 'swapped'),
  );
  return !busy && swappableShiftsInMonth(state, userId, day).length > 0;
}

/** Plantões pessoais ativos de hoje em diante: o que dá para passar adiante sem dia nem plantão fixo (lista do calendário). */
export function upcomingSwappableShifts(state: MockState, userId: string, now: Date): Shift[] {
  const from = startOfDay(now).toISOString();
  return state.shifts
    .filter(
      (s) => isPersonalShift(state, s) && s.assignedUserId === userId && isPersonalWorking(s) && s.startsAt >= from,
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

interface CandidatesInput {
  state: MockState;
  userId: string;
  now: Date;
  /** Plantão passado adiante já fixo. */
  shift?: Shift;
  /** Dia recebido já fixo (`yyyy-MM-dd`). */
  receivedDate?: string;
}

/** Plantões que a pessoa pode escolher como o passado adiante, conforme o que já veio fixo no diálogo de troca. */
export function swapCandidates({ state, userId, now, shift, receivedDate }: CandidatesInput): Shift[] {
  if (shift) return [shift];
  return receivedDate
    ? swappableShiftsInMonth(state, userId, receivedDate)
    : upcomingSwappableShifts(state, userId, now);
}

/**
 * Rascunho do dia de pagar ao escolher o plantão: paga-se com o mesmo horário e duração dele (dá para mudar), e o dia já
 * escolhido só fica se cair no mesmo mês (outro plantão pode ser de outro mês).
 */
export function draftForShift(draft: SlotDraft, shift: Shift | undefined): SlotDraft {
  if (!shift) return { ...draft, date: '' };
  return {
    date: draft.date && isSameSwapMonth(shift, draft.date) ? draft.date : '',
    period: shift.period,
    start: format(new Date(shift.startsAt), 'HH:mm'),
    hours: Math.min(24, Math.max(1, Math.round(shiftDurationHours(shift)))),
  };
}

/** Resumo antes de registrar (L-04): quem faz o plantão e em que dia a pessoa paga, com dia e horário nas duas pontas. */
export function swapSummary(
  shift: Shift,
  draft: SlotDraft,
  contactName?: string,
): { covered: string; payback: string } {
  const start = new Date(shift.startsAt);
  const window = dutyWindow(format(start, 'HH:mm'), shiftDurationHours(shift));
  return {
    covered: `${contactName ?? 'Outra pessoa'} faz o seu plantão de ${formatDayShort(start)}, ${window}.`,
    payback: `Você paga em ${formatDayShort(parseISO(draft.date))}, ${dutyWindow(draft.start, draft.hours)}.`,
  };
}

/**
 * A outra ponta da troca, para mostrar no dia de cada plantão: quando a pessoa paga, ou qual plantão ela está pagando.
 * O horário só aparece quando é diferente do plantão ao lado do qual o texto fica.
 */
export function swapOtherSide(state: MockState, { swap, role }: PersonalSwapInfo): string | undefined {
  const find = (id?: string) => state.shifts.find((s) => s.id === id);
  const [own, other] = [find(swap.shiftId), find(swap.receivedShiftId)];
  const shown = role === 'given' ? other : own;
  if (!shown) return undefined;
  const sameTime = own && other && shiftTimeLabel(own) === shiftTimeLabel(other);
  const when = sameTime ? formatDayShort(shown.startsAt) : shiftWhenLabel(shown);
  return role === 'given' ? `Você paga em ${when}` : `Você paga aqui o plantão de ${when}`;
}
