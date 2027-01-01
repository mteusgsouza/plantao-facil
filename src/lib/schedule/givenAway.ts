import type { Shift, ShiftTransfer, TransferType } from '../types';
import { historyOf } from './transfers';

/** Plantão que a pessoa passou adiante, só para exibir (nunca conta como plantão dela). */
export interface GivenAway {
  shift: Shift;
  /** Para quem ela passou. */
  toUserId: string;
  /** Como passou: troca, cobertura, devolução ou troca desfeita. */
  type: TransferType;
}

const WORKING = new Set(['scheduled', 'swapped']);
const OWNERSHIP = new Set<TransferType>(['swap', 'cover', 'undo', 'return']);

/** Último evento em que `userId` entregou o plantão a outra pessoa. */
function lastHandOver(shift: Shift, userId: string): ShiftTransfer | undefined {
  return historyOf(shift).findLast((h) => OWNERSHIP.has(h.type) && h.fromUserId === userId && h.toUserId !== userId);
}

/**
 * Plantões que `userId` passou adiante (está na cadeia entregando o plantão e hoje ele é de outra pessoa), com início
 * em [from, to). Só serve para mostrar no calendário pessoal: não entra em horas, contagens, próximo plantão,
 * disponibilidade, sobreposição, lotação nem em listas de plantões negociáveis. Pela privacidade (T-06) olha só a
 * própria cadeia da pessoa: nunca os plantões que outros passaram adiante.
 */
export function givenAwayShifts(
  shifts: Shift[],
  userId: string,
  range: { from: Date; to: Date; groupId?: string },
): GivenAway[] {
  const { from, to, groupId } = range;
  return shifts
    .filter(
      (s) =>
        s.assignedUserId !== userId &&
        s.kind === 'regular' &&
        WORKING.has(s.status) &&
        (!groupId || s.groupId === groupId) &&
        new Date(s.startsAt) >= from &&
        new Date(s.startsAt) < to,
    )
    .flatMap((shift) => {
      const hand = lastHandOver(shift, userId);
      return hand ? [{ shift, toUserId: hand.toUserId, type: hand.type }] : [];
    })
    .sort((a, b) => a.shift.startsAt.localeCompare(b.shift.startsAt));
}

/** "Trocado com Ana", "Coberto por Ana", "Devolvido para Ana"…; troca pessoal sem nome: "Plantão trocado". */
export function givenAwayLabel(type: TransferType, name?: string): string {
  if (!name) return 'Plantão trocado';
  if (type === 'cover') return `Coberto por ${name}`;
  if (type === 'return') return `Devolvido para ${name}`;
  if (type === 'undo') return `Troca desfeita: voltou para ${name}`;
  return `Trocado com ${name}`;
}
