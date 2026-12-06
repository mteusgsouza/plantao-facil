import type { AbsenceType, MockState, Shift } from '../types';

/**
 * Regra de tempo (V-06): falta só depois que o plantão começa; atestado vale a qualquer momento (inclusive de um
 * plantão futuro). Devolve a mensagem do impedimento, ou `undefined` se pode registrar.
 */
export function absenceTimingError(type: AbsenceType, startsAt: string, now: Date): string | undefined {
  if (type === 'absence' && new Date(startsAt).getTime() > now.getTime())
    return 'Só dá para marcar falta depois que o plantão começa.';
  return undefined;
}

/** Quem vê se foi falta ou atestado (e a observação): a pessoa que está com o plantão e os gerentes do grupo (V-06). */
export function canSeeAbsenceType(state: Pick<MockState, 'members'>, shift: Shift, viewerId: string): boolean {
  if (shift.assignedUserId === viewerId) return true;
  return state.members.some((m) => m.groupId === shift.groupId && m.userId === viewerId && m.role === 'manager');
}

/** Quem pode registrar, corrigir ou remover falta/atestado do plantão: a mesma regra de quem vê o tipo. */
export const canManageAbsence = canSeeAbsenceType;

/**
 * Status mostrado para o espectador: quem não pode ver o tipo (colega comum) vê falta e atestado só como `absent`,
 * exibido como "Ausente" (`isMaskedAbsence`).
 */
export function isMaskedAbsence(state: Pick<MockState, 'members'>, shift: Shift, viewerId: string): boolean {
  return (shift.status === 'absent' || shift.status === 'medical_leave') && !canSeeAbsenceType(state, shift, viewerId);
}
