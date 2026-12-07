import { formatDayShort, periodLabel } from '../../format';
import { isRemoteExtraShiftId } from '../../groups/mergeExtras';
import { isAvailable } from '../../schedule/availability';
import { parseSlotDate, sameSlot, shiftRange } from '../../schedule/slots';
import { historyOf } from '../../schedule/transfers';
import type { ExtraOffer, ExtraSlot, LeaveReason, LeaveRequest, MockState, Shift } from '../../types';
import { fmtName } from '../internal';
import { CURRENT_USER_ID } from '../emptyState';
import { nowIso } from './base';
import { managersOf, quietNotif } from './requestNotify';

const WORKING = new Set(['scheduled', 'swapped']);
const slotText = (s: ExtraSlot) => {
  const d = parseSlotDate(s.date);
  return `${d ? formatDayShort(d) : s.date} ${periodLabel(s.period).toLowerCase()}`;
};

/** Quem decide: o gerente indicado (`by`) se for do grupo; sem `by`, o primeiro gerente do grupo. */
function deciderOf(s: MockState, groupId: string, by?: string): string | undefined {
  const managers = managersOf(s, groupId);
  return by ? managers.find((m) => m === by) : managers[0];
}

// ---------------------------------------------------------------- folgas

export interface RequestLeaveInput {
  shiftIds: string[];
  reason: LeaveReason;
  note?: string;
}

/** Plantões que ainda podem entrar num pedido de folga: do usuário, ativos, futuros e sem pedido pendente (extra de grupo real não, A-16). */
export function leavableShifts(s: MockState, userId: string, now: Date): Shift[] {
  const pending = new Set(s.leaves.filter((l) => l.status === 'pending').flatMap((l) => l.shiftIds));
  return s.shifts
    .filter(
      (x) =>
        x.assignedUserId === userId &&
        WORKING.has(x.status) &&
        !isRemoteExtraShiftId(x.id) &&
        new Date(x.startsAt) > now &&
        !pending.has(x.id) &&
        !s.swaps.some((w) => w.status === 'pending' && w.requesterShiftId === x.id),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Cria o pedido de folga do usuário atual (só plantões do mesmo grupo do primeiro) e avisa os gerentes. */
export function requestLeave(s: MockState, id: string, input: RequestLeaveInput): MockState {
  const createdAt = nowIso();
  const ok = leavableShifts(s, CURRENT_USER_ID, new Date(createdAt));
  const picked = ok.filter((x) => input.shiftIds.includes(x.id));
  const groupId = picked[0]?.groupId;
  if (!groupId) return s;
  const shifts = picked.filter((x) => x.groupId === groupId);
  const leave: LeaveRequest = {
    id,
    userId: CURRENT_USER_ID,
    groupId,
    shiftIds: shifts.map((x) => x.id),
    reason: input.reason,
    note: input.note,
    status: 'pending',
    createdAt,
  };
  const body = `${fmtName(s, CURRENT_USER_ID)} pediu folga em ${shifts.length} ${shifts.length === 1 ? 'plantão' : 'plantões'}.`;
  return {
    ...s,
    leaves: [...s.leaves, leave],
    notifications: [
      ...managersOf(s, groupId, CURRENT_USER_ID).map((userId) =>
        quietNotif(
          s,
          { userId, type: 'leave_request', title: 'Novo pedido de folga', body, link: '/gerente/pedidos?tab=folgas' },
          createdAt,
        ),
      ),
      ...s.notifications,
    ],
  };
}

/** Cancela um pedido pendente do usuário atual. */
export function cancelLeave(s: MockState, id: string): MockState {
  const l = s.leaves.find((x) => x.id === id);
  if (!l || l.status !== 'pending' || l.userId !== CURRENT_USER_ID) return s;
  return { ...s, leaves: s.leaves.map((x) => (x.id === id ? { ...x, status: 'cancelled' } : x)) };
}

export interface DecideLeaveInput {
  approve: boolean;
  managerNote?: string;
  /** Gerente que decide; padrão: o primeiro gerente do grupo. Quem não é gerente do grupo não decide. */
  by?: string;
}

/** Aprova (plantões viram `day_off`) ou recusa um pedido pendente; avisa o solicitante. */
export function decideLeave(s: MockState, id: string, input: DecideLeaveInput): MockState {
  const l = s.leaves.find((x) => x.id === id);
  if (!l || l.status !== 'pending') return s;
  const decidedBy = deciderOf(s, l.groupId, input.by);
  if (!decidedBy) return s;
  const decidedAt = nowIso();
  const ids = new Set(l.shiftIds);
  return {
    ...s,
    leaves: s.leaves.map((x) =>
      x.id === id
        ? {
            ...x,
            status: input.approve ? 'approved' : 'rejected',
            decidedAt,
            decidedBy,
            managerNote: input.managerNote,
          }
        : x,
    ),
    shifts: input.approve
      ? s.shifts.map((x) =>
          ids.has(x.id) && WORKING.has(x.status)
            ? {
                ...x,
                status: 'day_off',
                history: [
                  ...historyOf(x),
                  { type: 'leave', fromUserId: x.assignedUserId, toUserId: decidedBy, at: decidedAt },
                ],
              }
            : x,
        )
      : s.shifts,
    notifications: [
      quietNotif(
        s,
        {
          userId: l.userId,
          type: 'leave_decision',
          title: input.approve ? 'Folga aprovada' : 'Folga recusada',
          body: `${fmtName(s, decidedBy)} ${input.approve ? 'aprovou' : 'recusou'} seu pedido de folga.`,
          link: '/pedidos?tab=folgas',
        },
        decidedAt,
      ),
      ...s.notifications,
    ],
  };
}

// ---------------------------------------------------------------- ofertas de extra

export interface OfferExtraInput {
  groupId: string;
  slots: ExtraSlot[];
  note?: string;
}

/** Slot livre para o usuário? (sem sobreposição/falta/compromisso; emendas são permitidas.) */
export function slotIsFree(s: MockState, userId: string, groupId: string, slot: ExtraSlot): boolean {
  const g = s.groups.find((x) => x.id === groupId);
  const range = g ? shiftRange(g, slot.date, slot.period) : null;
  if (!range) return false;
  return isAvailable({ userId, startsAt: range.start, endsAt: range.end }, s).ok;
}

/** Cria a oferta de extra do usuário atual (descarta turnos repetidos/ocupados) e avisa os gerentes. */
export function offerExtra(s: MockState, id: string, input: OfferExtraInput): MockState {
  const isMember = s.members.some(
    (m) => m.groupId === input.groupId && m.userId === CURRENT_USER_ID && m.status !== 'pending',
  );
  const slots = input.slots.filter(
    (sl, i) => input.slots.findIndex((o) => sameSlot(o, sl)) === i && slotIsFree(s, CURRENT_USER_ID, input.groupId, sl),
  );
  if (!isMember || slots.length === 0) return s;
  const createdAt = nowIso();
  const offer: ExtraOffer = {
    id,
    userId: CURRENT_USER_ID,
    groupId: input.groupId,
    slots,
    note: input.note,
    status: 'pending',
    createdAt,
  };
  const body = `${fmtName(s, CURRENT_USER_ID)} se ofereceu para ${slots.length} ${slots.length === 1 ? 'turno extra' : 'turnos extras'}.`;
  return {
    ...s,
    extraOffers: [...s.extraOffers, offer],
    notifications: [
      ...managersOf(s, input.groupId, CURRENT_USER_ID).map((userId) =>
        quietNotif(
          s,
          { userId, type: 'extra_offer', title: 'Oferta de extra', body, link: '/gerente/pedidos?tab=extras' },
          createdAt,
        ),
      ),
      ...s.notifications,
    ],
  };
}

export function cancelExtraOffer(s: MockState, id: string): MockState {
  const o = s.extraOffers.find((x) => x.id === id);
  if (!o || o.status !== 'pending' || o.userId !== CURRENT_USER_ID) return s;
  return { ...s, extraOffers: s.extraOffers.map((x) => (x.id === id ? { ...x, status: 'cancelled' } : x)) };
}

export interface DecideExtraOfferInput {
  /** Turnos aprovados (entre os oferecidos); vazio = recusa. */
  approvedSlots: ExtraSlot[];
  managerNote?: string;
  by?: string;
}

/** Cria os plantões extra dos slots aprovados, um a um: slots que gerariam sobreposição são recusados. */
function createOfferShifts(s: MockState, o: ExtraOffer, approved: ExtraSlot[], decidedBy: string) {
  const group = s.groups.find((g) => g.id === o.groupId);
  let cur = s;
  const done: ExtraSlot[] = [];
  for (const slot of approved) {
    const range = group ? shiftRange(group, slot.date, slot.period) : null;
    if (!range || !slotIsFree(cur, o.userId, o.groupId, slot)) continue;
    const shift: Shift = {
      id: `offer_${o.id}_${slot.date}_${slot.period}`,
      groupId: o.groupId,
      originalUserId: o.userId,
      assignedUserId: o.userId,
      startsAt: range.start.toISOString(),
      endsAt: range.end.toISOString(),
      period: slot.period,
      kind: 'extra',
      status: 'scheduled',
      history: [{ type: 'extra', fromUserId: decidedBy, toUserId: o.userId, at: nowIso() }],
    };
    cur = { ...cur, shifts: [...cur.shifts, shift] };
    done.push(slot);
  }
  return { state: cur, done };
}

/** Aprova (total ou parcialmente) ou recusa a oferta de extra; avisa quem se ofereceu. */
export function decideExtraOffer(s: MockState, id: string, input: DecideExtraOfferInput): MockState {
  const o = s.extraOffers.find((x) => x.id === id);
  if (!o || o.status !== 'pending') return s;
  const decidedBy = deciderOf(s, o.groupId, input.by);
  if (!decidedBy) return s;
  const wanted = o.slots.filter((sl) => input.approvedSlots.some((a) => sameSlot(a, sl)));
  const { state, done } = createOfferShifts(s, o, wanted, decidedBy);
  const status = done.length === 0 ? 'rejected' : done.length === o.slots.length ? 'approved' : 'partially_approved';
  const decidedAt = nowIso();
  const body =
    done.length === 0
      ? `${fmtName(s, decidedBy)} não aprovou sua oferta de extra.`
      : `${fmtName(s, decidedBy)} aprovou: ${done.map(slotText).join(', ')}.`;
  return {
    ...state,
    extraOffers: state.extraOffers.map((x) =>
      x.id === id ? { ...x, status, approvedSlots: done, decidedAt, decidedBy, managerNote: input.managerNote } : x,
    ),
    notifications: [
      quietNotif(
        s,
        {
          userId: o.userId,
          type: 'extra_offer_decision',
          title: done.length === 0 ? 'Oferta de extra recusada' : 'Oferta de extra aprovada',
          body,
          link: '/pedidos?tab=extras',
        },
        decidedAt,
      ),
      ...state.notifications,
    ],
  };
}
