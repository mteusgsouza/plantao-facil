import { contactUserId, toContactColor, toContactIcon } from '../personal/contacts';
import { CURRENT_USER_ID } from '../mock/emptyState';
import type { PersonalContact, PersonalSwap, PersonalVacation, Shift } from '../types';
import { remoteExtraShiftId } from './mergeExtras';
import type { PersonalContactRow, PersonalSwapRow, PersonalVacationRow } from './rows';

export const toContact = (r: PersonalContactRow): PersonalContact => ({
  id: r.id,
  name: r.name,
  color: toContactColor(r.color),
  icon: toContactIcon(r.icon),
});

export const toVacation = (r: PersonalVacationRow): PersonalVacation => ({
  id: r.id,
  from: r.from_date,
  to: r.to_date,
  ...(r.group_id ? { groupId: r.group_id } : {}),
});

export const toPersonalSwap = (r: PersonalSwapRow, authUserId: string): PersonalSwap => ({
  id: r.id,
  groupId: r.group_id,
  shiftId: r.shift_id,
  ...(r.contact_id ? { contactId: r.contact_id } : {}),
  ...(r.received_extra_id ? { receivedShiftId: remoteExtraShiftId(r.received_extra_id, authUserId) } : {}),
  ...(r.note ? { note: r.note } : {}),
  createdAt: new Date(r.created_at).toISOString(),
});

/**
 * Plantão recebido numa troca pessoal (P-09): o banco o grava como extra já aceito, mas para a pessoa ele é um plantão
 * trocado ("Trocado com Fulano", C-10): status `swapped`, veio do contato, e conta como plantão comum (não como extra).
 */
export function applyPersonalReceived(shifts: Shift[], swaps: PersonalSwap[]): Shift[] {
  const byShift = new Map(swaps.filter((s) => s.receivedShiftId).map((s) => [s.receivedShiftId!, s]));
  if (!byShift.size) return shifts;
  return shifts.map((x) => {
    const swap = byShift.get(x.id);
    if (!swap) return x;
    const from = contactUserId(swap.contactId);
    return {
      ...x,
      kind: 'regular',
      status: 'swapped',
      originalUserId: from,
      history: [{ type: 'swap', fromUserId: from, toUserId: CURRENT_USER_ID, at: swap.createdAt }],
    };
  });
}

/**
 * Plantão que a pessoa passou adiante numa troca pessoal (P-09): passa a ser "de" quem recebeu (o contato), com a troca
 * na cadeia, e some das contas da pessoa; o calendário o mostra apagado ("Trocado com Fulano", C-10). O banco guarda
 * `given_away` (que `toOverrideShift` já lê como `swapped` com o contato removido); aqui entra o contato certo.
 */
export function applyPersonalSwaps(shifts: Shift[], swaps: PersonalSwap[]): Shift[] {
  if (!swaps.length) return shifts;
  const byShift = new Map(swaps.map((s) => [s.shiftId, s]));
  return shifts.map((x) => {
    const swap = byShift.get(x.id);
    if (!swap) return x;
    const to = contactUserId(swap.contactId);
    return {
      ...x,
      originalUserId: CURRENT_USER_ID,
      assignedUserId: to,
      status: 'swapped',
      history: [{ type: 'swap', fromUserId: CURRENT_USER_ID, toUserId: to, at: swap.createdAt }],
    };
  });
}
