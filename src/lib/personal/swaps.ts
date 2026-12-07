import type { MockState, PersonalContact, PersonalSwap, Shift } from '../types';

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
