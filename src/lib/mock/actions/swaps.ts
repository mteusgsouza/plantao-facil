import type { MockState, SwapRequest } from '../../types';
import { isAvailable } from '../../schedule/availability';
import { swapKind, transferShift } from '../../schedule/transfers';
import { fmtName } from '../internal';
import { nowIso, notif } from './base';
import { quietNotif } from './requestNotify';
import { acceptReturn, acceptUndo, transferAcceptedNotif, transferAcceptError } from './transfers';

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
  if (swapKind(sw) !== 'swap') return transferAcceptError(s, sw, acceptedShiftId);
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

/** Aceita o pedido (devolve o mesmo estado se não puder): troca inverte `assignedUserId` (`originalUserId` permanece) e registra a cadeia; desfazer/devolver seguem `transfers.ts`. Sem acceptedShiftId usa a 1ª oferecida (se houver). */
export function acceptSwap(s: MockState, swapId: string, acceptedShiftId?: string): MockState {
  const sw = s.swaps.find((x) => x.id === swapId);
  if (!sw || sw.status !== 'pending') return s;
  const accepted = acceptedShiftId ?? sw.offeredShiftIds[0];
  const respondedAt = nowIso();
  const kind = swapKind(sw);
  if (kind !== 'swap') {
    const next = kind === 'undo' ? acceptUndo(s, sw, respondedAt) : acceptReturn(s, sw, accepted, respondedAt);
    return next === s
      ? s
      : { ...next, notifications: [transferAcceptedNotif(s, sw, respondedAt), ...next.notifications] };
  }
  if (swapOverlapError(s, sw, accepted)) return s;
  const entry = { fromUserId: sw.requesterId, toUserId: sw.targetId, at: respondedAt, requestId: swapId };
  return {
    ...s,
    swaps: s.swaps.map((x) =>
      x.id === swapId ? { ...x, status: 'accepted', acceptedShiftId: accepted, respondedAt } : x,
    ),
    shifts: s.shifts.map((x) => {
      if (x.id === sw.requesterShiftId) return transferShift(x, { ...entry, type: accepted ? 'swap' : 'cover' });
      if (accepted && x.id === accepted)
        return transferShift(x, {
          type: 'swap',
          fromUserId: sw.targetId,
          toUserId: sw.requesterId,
          at: respondedAt,
          requestId: swapId,
        });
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

const KIND_OF = { swap: ' de troca', undo: ' para desfazer a troca', return: ' de devolução' } as const;
function closeTitle(kind: keyof typeof KIND_OF, status: 'rejected' | 'cancelled', actor: string): string {
  if (kind === 'swap') return status === 'rejected' ? `Troca recusada por ${actor}` : 'Pedido de troca cancelado';
  const what = kind === 'undo' ? 'Pedido para desfazer troca' : 'Pedido de devolução';
  return status === 'rejected' ? `${what} recusado por ${actor}` : `${what} cancelado`;
}
function closeSwap(s: MockState, swapId: string, status: 'rejected' | 'cancelled'): MockState {
  const sw = s.swaps.find((x) => x.id === swapId);
  if (!sw || sw.status !== 'pending') return s;
  const respondedAt = nowIso();
  const notifyId = status === 'rejected' ? sw.requesterId : sw.targetId;
  const actor = status === 'rejected' ? sw.targetId : sw.requesterId;
  const kind = swapKind(sw);
  const title = closeTitle(kind, status, fmtName(s, actor));
  const input = {
    userId: notifyId,
    type: 'swap_response' as const,
    title,
    body:
      status === 'rejected'
        ? `${fmtName(s, actor)} recusou seu pedido${KIND_OF[kind]}.`
        : `${fmtName(s, actor)} cancelou o pedido${KIND_OF[kind]}.`,
    link: kind === 'swap' ? '/trocas' : '/pedidos?tab=trocas',
  };
  return {
    ...s,
    swaps: s.swaps.map((x) => (x.id === swapId ? { ...x, status, respondedAt } : x)),
    shifts: s.shifts.map((x) =>
      x.id === sw.requesterShiftId && x.swapRequestId === swapId ? { ...x, swapRequestId: undefined } : x,
    ),
    notifications: [kind === 'swap' ? notif(input) : quietNotif(s, input, respondedAt), ...s.notifications],
  };
}
export const rejectSwap = (s: MockState, swapId: string) => closeSwap(s, swapId, 'rejected');
export const cancelSwap = (s: MockState, swapId: string) => closeSwap(s, swapId, 'cancelled');
