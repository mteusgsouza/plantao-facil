import { dayLabel } from '../../format';
import { isAvailable } from '../../schedule/availability';
import {
  canRequestReturn,
  canUndo,
  historyOf,
  noticeLabel,
  swapShiftIds,
  transferShift,
} from '../../schedule/transfers';
import type { MockState, Shift, SwapRequest } from '../../types';
import { fmtName } from '../internal';
import { nowDate } from './base';
import { quietNotif } from './requestNotify';

const WORKING = new Set(['scheduled', 'swapped']);
const shiftOf = (s: MockState, id: string) => s.shifts.find((x) => x.id === id);
const byId = (s: MockState, ids: string[]) => ids.flatMap((id) => shiftOf(s, id) ?? []);

export interface RequestUndoInput {
  swapId: string;
  userId: string;
  /** Obrigatória: a troca precisa ser negociada antes. */
  message: string;
  now?: Date;
}

/** Pede para desfazer uma troca direta já aceita. A outra pessoa da troca é notificada e precisa aceitar. */
export function requestUndo(s: MockState, id: string, input: RequestUndoInput): MockState {
  const orig = s.swaps.find((x) => x.id === input.swapId);
  const message = input.message.trim();
  const now = input.now ?? nowDate();
  if (!orig || !message || !canUndo(s, orig.id, input.userId, now).ok) return s;
  const otherId = orig.requesterId === input.userId ? orig.targetId : orig.requesterId;
  const createdAt = now.toISOString();
  const shifts = byId(s, swapShiftIds(orig));
  const first = shifts.map((x) => x.startsAt).sort()[0]!;
  const swap: SwapRequest = {
    id,
    kind: 'undo',
    undoOfSwapId: orig.id,
    requesterId: input.userId,
    targetId: otherId,
    requesterShiftId: orig.requesterShiftId,
    offeredShiftIds: orig.acceptedShiftId ? [orig.acceptedShiftId] : [],
    status: 'pending',
    message,
    createdAt,
  };
  const name = fmtName(s, input.userId);
  return {
    ...s,
    swaps: [...s.swaps, swap],
    notifications: [
      quietNotif(
        s,
        {
          userId: otherId,
          type: 'swap_request',
          title: `Pedido para desfazer troca de ${name}`,
          body: `${name} quer desfazer a troca de ${dayLabel(first)} (${noticeLabel(first, now)}).`,
          link: '/pedidos?tab=trocas',
        },
        createdAt,
      ),
      ...s.notifications,
    ],
  };
}

export interface RequestReturnInput {
  shiftId: string;
  userId: string;
  message: string;
  /** Plantões do solicitante oferecidos a quem está com o plantão hoje, em contrapartida (vazio = sem contrapartida). */
  offeredShiftIds: string[];
  now?: Date;
}

/** Pede de volta um plantão que passou adiante; quem está com ele hoje decide. Usa o mesmo fluxo de troca. */
export function requestReturn(s: MockState, id: string, input: RequestReturnInput): MockState {
  const shift = shiftOf(s, input.shiftId);
  const message = input.message.trim();
  const now = input.now ?? nowDate();
  if (!shift || !message || !canRequestReturn(s, shift.id, input.userId, now).ok) return s;
  const mine = new Set(s.shifts.filter((x) => x.assignedUserId === input.userId).map((x) => x.id));
  const createdAt = now.toISOString();
  const swap: SwapRequest = {
    id,
    kind: 'return',
    requesterId: input.userId,
    targetId: shift.assignedUserId,
    requesterShiftId: shift.id,
    offeredShiftIds: input.offeredShiftIds.filter((x) => mine.has(x)),
    status: 'pending',
    message,
    createdAt,
  };
  const name = fmtName(s, input.userId);
  return {
    ...s,
    swaps: [...s.swaps, swap],
    notifications: [
      quietNotif(
        s,
        {
          userId: shift.assignedUserId,
          type: 'swap_request',
          title: `Pedido de devolução de ${name}`,
          body: `${name} quer o plantão de ${dayLabel(shift.startsAt)} de volta (${noticeLabel(shift.startsAt, now)}).`,
          link: '/pedidos?tab=trocas',
        },
        createdAt,
      ),
      ...s.notifications,
    ],
  };
}

/** Quem tinha o plantão antes do último evento. */
const previousHolder = (x: Shift) => historyOf(x).at(-1)?.fromUserId ?? x.originalUserId;

/** Plantões da troca original e para quem cada um volta. */
function undoTargets(s: MockState, sw: SwapRequest) {
  const orig = s.swaps.find((x) => x.id === sw.undoOfSwapId);
  return orig ? byId(s, swapShiftIds(orig)).map((x) => ({ shift: x, to: previousHolder(x) })) : [];
}

/** Motivo de não poder aceitar o pedido (desfazer ou devolver), ou undefined se pode. */
export function transferAcceptError(s: MockState, sw: SwapRequest, acceptedShiftId?: string): string | undefined {
  return sw.kind === 'undo' ? undoAcceptError(s, sw) : returnAcceptError(s, sw, acceptedShiftId);
}

function undoAcceptError(s: MockState, sw: SwapRequest): string | undefined {
  const orig = s.swaps.find((x) => x.id === sw.undoOfSwapId);
  const targets = undoTargets(s, sw);
  const ids = orig ? swapShiftIds(orig) : [];
  if (!orig || targets.length !== ids.length || targets.some((t) => historyOf(t.shift).at(-1)?.requestId !== orig.id))
    return 'Um dos plantões já mudou de mãos; a troca não pode mais ser desfeita.';
  for (const { shift, to } of targets) {
    const r = isAvailable({ userId: to, startsAt: shift.startsAt, endsAt: shift.endsAt }, s, { ignoreShiftIds: ids });
    if (r.reason === 'overlap') return `${fmtName(s, to)} já tem plantão em ${dayLabel(shift.startsAt)}.`;
  }
  return undefined;
}

function returnAcceptError(s: MockState, sw: SwapRequest, acceptedShiftId?: string): string | undefined {
  const shift = shiftOf(s, sw.requesterShiftId);
  if (!shift || shift.assignedUserId !== sw.targetId || !WORKING.has(shift.status))
    return 'O plantão mudou de mãos; o pedido não vale mais.';
  const chosen = acceptedShiftId ? shiftOf(s, acceptedShiftId) : undefined;
  const ignore = chosen ? [chosen.id] : [];
  const mine = isAvailable({ userId: sw.requesterId, startsAt: shift.startsAt, endsAt: shift.endsAt }, s, {
    ignoreShiftIds: ignore,
  });
  if (mine.reason === 'overlap') return `${fmtName(s, sw.requesterId)} já tem plantão nesse horário.`;
  if (!chosen) return undefined;
  const hers = isAvailable({ userId: sw.targetId, startsAt: chosen.startsAt, endsAt: chosen.endsAt }, s, {
    ignoreShiftIds: [shift.id],
  });
  return hers.reason === 'overlap'
    ? `${fmtName(s, sw.targetId)} já tem plantão no horário da data escolhida.`
    : undefined;
}

/** Aceita o pedido de desfazer: os dois plantões voltam, de uma vez, a quem tinha antes (entradas `undo`). */
export function acceptUndo(s: MockState, sw: SwapRequest, respondedAt: string): MockState {
  if (undoAcceptError(s, sw)) return s;
  const back = new Map(undoTargets(s, sw).map((t) => [t.shift.id, t.to]));
  return {
    ...s,
    shifts: s.shifts.map((x) => {
      const to = back.get(x.id);
      return to
        ? transferShift(x, {
            type: 'undo',
            fromUserId: x.assignedUserId,
            toUserId: to,
            at: respondedAt,
            requestId: sw.id,
          })
        : x;
    }),
    swaps: s.swaps.map((x) => (x.id === sw.id ? { ...x, status: 'accepted', respondedAt } : x)),
  };
}

/** Aceita o pedido de devolução: só o plantão pedido volta (`return`); a contrapartida escolhida passa a quem aceitou. */
export function acceptReturn(
  s: MockState,
  sw: SwapRequest,
  accepted: string | undefined,
  respondedAt: string,
): MockState {
  if (returnAcceptError(s, sw, accepted)) return s;
  return {
    ...s,
    shifts: s.shifts.map((x) => {
      if (x.id === sw.requesterShiftId)
        return transferShift(x, {
          type: 'return',
          fromUserId: sw.targetId,
          toUserId: sw.requesterId,
          at: respondedAt,
          requestId: sw.id,
        });
      if (accepted && x.id === accepted)
        return transferShift(x, {
          type: 'swap',
          fromUserId: sw.requesterId,
          toUserId: sw.targetId,
          at: respondedAt,
          requestId: sw.id,
        });
      return x;
    }),
    swaps: s.swaps.map((x) =>
      x.id === sw.id ? { ...x, status: 'accepted', acceptedShiftId: accepted, respondedAt } : x,
    ),
  };
}

/** Notificação para quem pediu, depois de aceito. */
export function transferAcceptedNotif(s: MockState, sw: SwapRequest, respondedAt: string) {
  const who = fmtName(s, sw.targetId);
  const undo = sw.kind === 'undo';
  return quietNotif(
    s,
    {
      userId: sw.requesterId,
      type: 'swap_response',
      title: undo ? `Troca desfeita por ${who}` : `Plantão devolvido por ${who}`,
      body: undo ? `${who} aceitou desfazer a troca.` : `${who} aceitou devolver o plantão.`,
      link: '/pedidos?tab=trocas&sub=historico',
    },
    respondedAt,
  );
}
