import { endOfMonth, format, parseISO, startOfDay, startOfMonth } from 'date-fns';
import type { MockState, PersonalContact, PersonalSwap, Shift } from '../types';
import { isPersonalShift } from './contacts';
import { withPeriod, type PeriodStarts, type SlotDraft } from './slot';

export interface PersonalSwapInfo {
  swap: PersonalSwap;
  /** `given`: o plantão que a pessoa passou adiante; `received`: o que ela recebeu em troca. */
  role: 'given' | 'received';
  /** Ausente se o contato foi apagado. */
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

/** Motivo de não dar para registrar a troca ainda (ou nada se o recebido está no mesmo mês). */
export function swapReceivedError(shift: Pick<Shift, 'startsAt'> | undefined, day: string): string | undefined {
  if (!shift) return 'Escolha o plantão que você trocou.';
  if (!day) return 'Escolha o dia da troca.';
  if (!isSameSwapMonth(shift, day)) return 'O dia da troca precisa ser no mesmo mês do seu plantão.';
  return undefined;
}

/**
 * "Registrar troca" num dia sem plantão pessoal trabalhando (P-09): a pessoa recebe esse dia e escolhe qual plantão do
 * mês passou adiante. Precisa de pelo menos um plantão pessoal ativo no mesmo mês.
 */
export function canRegisterSwapOnDay(state: MockState, userId: string, day: string, dayShifts: Shift[]): boolean {
  const busy = dayShifts.some(
    (s) => isPersonalShift(state, s) && s.assignedUserId === userId && s.status === 'scheduled',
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

/** O que ainda falta no diálogo de troca, na ordem dos campos (plantão, contato, dia); nada se dá para registrar. */
export function swapFormError(input: {
  shift?: Pick<Shift, 'startsAt'>;
  contactId?: string;
  day: string;
}): string | undefined {
  if (input.shift && !input.contactId) return 'Escolha ou cadastre a pessoa com quem você trocou.';
  return swapReceivedError(input.shift, input.day);
}

/**
 * Rascunho do plantão da troca ao escolher outro plantão: o turno volta ao início padrão da escala dele e o dia da troca
 * só fica se ainda cair no mesmo mês (outro plantão pode ser de outro mês).
 */
export function draftForShift(draft: SlotDraft, shift: Shift | undefined, group?: PeriodStarts): SlotDraft {
  const next = withPeriod(draft, draft.period, group);
  return { ...next, date: shift && isSameSwapMonth(shift, draft.date) ? draft.date : '' };
}
