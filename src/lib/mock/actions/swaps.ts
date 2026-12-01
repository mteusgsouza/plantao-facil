import type { MockState, SwapRequest } from '../../types';
import { isAvailable } from '../../schedule/availability';
import { fmtName } from '../internal';
import { nowIso, notif } from './base';

export interface RequestSwapInput {
  requesterShiftId: string;
  targetId: string;
  offeredShiftIds: string[];
  message?: string;
}
export function requestSwap(s: MockState, id: string, input: RequestSwapInput): MockState {
  const shift = s.shifts.find((x) => x.id === input.requesterShiftId);
  if (!shift) return s;
  const swap: SwapRequest = {
    id,
    requesterId: shift.assignedUserId,
    targetId: input.targetId,
    requesterShiftId: shift.id,
    offeredShiftIds: input.offeredShiftIds,
    status: 'pending',
    message: input.message,
    createdAt: nowIso(),
  };
  return {
    ...s,
    swaps: [...s.swaps, swap],
    shifts: s.shifts.map((x) => (x.id === shift.id ? { ...x, swapRequestId: id } : x)),
    notifications: [
      notif({
        userId: input.targetId,
        type: 'swap_request',
        title: `Pedido de troca de ${fmtName(s, shift.assignedUserId)}`,
        body: `${fmtName(s, shift.assignedUserId)} pediu que você cubra um plantão.`,
        link: '/trocas',
      }),
      ...s.notifications,
    ],
  };
}

/** Mensagem de erro se aceitar a troca geraria plantões sobrepostos para alguém; senão undefined. */
export function swapOverlapError(s: MockState, sw: SwapRequest, acceptedShiftId?: string): string | undefined {
  const rs = s.shifts.find((x) => x.id === sw.requesterShiftId);
  if (!rs) return undefined;
  const mine = isAvailable({ userId: sw.targetId, startsAt: rs.startsAt, endsAt: rs.endsAt }, s, {
    ignoreShiftIds: acceptedShiftId ? [acceptedShiftId] : [],
  });
  if (mine.reason === 'overlap') return `${fmtName(s, sw.targetId)} já tem plantão nesse horário.`;
  const ac = acceptedShiftId ? s.shifts.find((x) => x.id === acceptedShiftId) : undefined;
  if (ac) {
    const hers = isAvailable({ userId: sw.requesterId, startsAt: ac.startsAt, endsAt: ac.endsAt }, s, {
      ignoreShiftIds: [rs.id],
    });
    if (hers.reason === 'overlap') return `${fmtName(s, sw.requesterId)} já tem plantão no horário da data escolhida.`;
  }
  return undefined;
}

/** Aceita a troca (devolve o mesmo estado se gerar sobreposição): inverte assignedUserId (originalUserId permanece), status 'swapped'. Sem acceptedShiftId usa a 1ª oferecida (se houver). */
export function acceptSwap(s: MockState, swapId: string, acceptedShiftId?: string): MockState {
  const sw = s.swaps.find((x) => x.id === swapId);
  if (!sw || sw.status !== 'pending') return s;
  const accepted = acceptedShiftId ?? sw.offeredShiftIds[0];
  if (swapOverlapError(s, sw, accepted)) return s;
  const respondedAt = nowIso();
  return {
    ...s,
    swaps: s.swaps.map((x) =>
      x.id === swapId ? { ...x, status: 'accepted', acceptedShiftId: accepted, respondedAt } : x,
    ),
    shifts: s.shifts.map((x) => {
      if (x.id === sw.requesterShiftId)
        return { ...x, assignedUserId: sw.targetId, status: 'swapped', swapRequestId: swapId };
      if (accepted && x.id === accepted)
        return { ...x, assignedUserId: sw.requesterId, status: 'swapped', swapRequestId: swapId };
      return x;
    }),
    notifications: [
      notif({
        userId: sw.requesterId,
        type: 'swap_response',
        title: `Troca aceita por ${fmtName(s, sw.targetId)}`,
        body: `${fmtName(s, sw.targetId)} aceitou seu pedido de troca.`,
        link: '/trocas',
      }),
      ...s.notifications,
    ],
  };
}

function closeSwap(s: MockState, swapId: string, status: 'rejected' | 'cancelled'): MockState {
  const sw = s.swaps.find((x) => x.id === swapId);
  if (!sw || sw.status !== 'pending') return s;
  const respondedAt = nowIso();
  const notifyId = status === 'rejected' ? sw.requesterId : sw.targetId;
  const actor = status === 'rejected' ? sw.targetId : sw.requesterId;
  return {
    ...s,
    swaps: s.swaps.map((x) => (x.id === swapId ? { ...x, status, respondedAt } : x)),
    shifts: s.shifts.map((x) =>
      x.id === sw.requesterShiftId && x.swapRequestId === swapId ? { ...x, swapRequestId: undefined } : x,
    ),
    notifications: [
      notif({
        userId: notifyId,
        type: 'swap_response',
        title: status === 'rejected' ? `Troca recusada por ${fmtName(s, actor)}` : `Pedido de troca cancelado`,
        body:
          status === 'rejected'
            ? `${fmtName(s, actor)} recusou seu pedido de troca.`
            : `${fmtName(s, actor)} cancelou o pedido de troca.`,
        link: '/trocas',
      }),
      ...s.notifications,
    ],
  };
}
export const rejectSwap = (s: MockState, swapId: string) => closeSwap(s, swapId, 'rejected');
export const cancelSwap = (s: MockState, swapId: string) => closeSwap(s, swapId, 'cancelled');
