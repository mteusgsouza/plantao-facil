import { addMonths, startOfDay } from 'date-fns';
import { generateShifts } from '../schedule/generate';
import type {
  AbsenceType, AppNotification, ExtraInviteStatus, ExtraRequest, Group, MockState, NotificationPrefs,
  NotificationType, PersonalEvent, Period, Role, SchedulePattern, SwapRequest,
} from '../types';
import { isAvailable } from '../schedule/availability';
import { fmtName, freeMembersForState } from './internal';
import { MOCK_NOW, CURRENT_USER_ID, SEED_FROM, SEED_TO } from './seed';

/** Funções puras (state -> state) usadas pelo store. Podem ser testadas sem React. */

const LOAD_AT = Date.now();
/** "Agora" do mock: 2026-12-01 09:00 + tempo real decorrido desde o carregamento. */
export const nowDate = () => new Date(MOCK_NOW.getTime() + (Date.now() - LOAD_AT));
export const nowIso = () => nowDate().toISOString();
export const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function notif(userId: string, type: NotificationType, title: string, body: string, link?: string): AppNotification {
  return { id: newId('n'), userId, type, title, body, sendAt: nowIso(), read: false, link };
}

export interface CreatePatternInput {
  userId?: string;
  groupId: string;
  kind: SchedulePattern['kind'];
  parity?: 'even' | 'odd';
  weekdays?: number[];
  /** 'HH:mm' */
  startTime: string;
  /** cycle: primeiro plantao do ciclo (ISO). parity/weekdays: opcional (padrao: inicio de hoje). */
  anchorStart?: string;
  dutyHours: number;
  cycleHours?: number;
  label: string;
}
/** Cria o padrao e gera os plantoes ate SEED_TO. Desativa padroes anteriores do mesmo usuario/grupo e remove seus plantoes futuros ainda agendados. */
export function createPattern(s: MockState, id: string, input: CreatePatternInput): MockState {
  const group = s.groups.find((g) => g.id === input.groupId);
  if (!group) return s;
  const userId = input.userId ?? CURRENT_USER_ID;
  const nowD = nowDate();
  const today = startOfDay(nowD);
  const anchorStart = input.anchorStart ?? today.toISOString();
  const pattern: SchedulePattern = {
    id, userId, groupId: input.groupId, kind: input.kind, parity: input.parity, weekdays: input.weekdays,
    startTime: input.startTime, anchorStart, dutyHours: input.dutyHours, cycleHours: input.cycleHours ?? 24, label: input.label, active: true,
  };
  const old = new Set(s.patterns.filter((p) => p.userId === userId && p.groupId === input.groupId && p.active).map((p) => p.id));
  const now = nowD.getTime();
  const anchor = new Date(anchorStart);
  const to = new Date(Math.max(SEED_TO.getTime(), addMonths(anchor, 4).getTime(), addMonths(today, 4).getTime()));
  const from = new Date(Math.min(SEED_FROM.getTime(), anchor.getTime()));
  const kept = s.shifts.filter((x) => !(x.scheduleId && old.has(x.scheduleId) && x.status === 'scheduled' && new Date(x.startsAt).getTime() >= now));
  // Nunca gera plantão que se sobreponha a outro já atribuído ao usuário (em qualquer grupo).
  const fresh = generateShifts(pattern, group, from, to).filter(
    (x) => !s.shifts.some((y) => y.id === x.id) && isAvailable(userId, x.startsAt, x.endsAt, { ...s, shifts: kept }, 0).reason !== 'overlap',
  );
  return {
    ...s,
    patterns: [...s.patterns.map((p) => (old.has(p.id) ? { ...p, active: false } : p)), pattern],
    shifts: [...kept, ...fresh],
  };
}

export interface RequestSwapInput { requesterShiftId: string; targetId: string; offeredShiftIds: string[]; message?: string }
export function requestSwap(s: MockState, id: string, input: RequestSwapInput): MockState {
  const shift = s.shifts.find((x) => x.id === input.requesterShiftId);
  if (!shift) return s;
  const swap: SwapRequest = {
    id, requesterId: shift.assignedUserId, targetId: input.targetId, requesterShiftId: shift.id,
    offeredShiftIds: input.offeredShiftIds, status: 'pending', message: input.message, createdAt: nowIso(),
  };
  return {
    ...s,
    swaps: [...s.swaps, swap],
    shifts: s.shifts.map((x) => (x.id === shift.id ? { ...x, swapRequestId: id } : x)),
    notifications: [
      notif(input.targetId, 'swap_request', `Pedido de troca de ${fmtName(s, shift.assignedUserId)}`, `${fmtName(s, shift.assignedUserId)} pediu que você cubra um plantão.`, '/trocas'),
      ...s.notifications,
    ],
  };
}

/** Mensagem de erro se aceitar a troca geraria plantões sobrepostos para alguém; senão undefined. */
export function swapOverlapError(s: MockState, sw: SwapRequest, acceptedShiftId?: string): string | undefined {
  const rs = s.shifts.find((x) => x.id === sw.requesterShiftId);
  if (!rs) return undefined;
  const mine = isAvailable(sw.targetId, rs.startsAt, rs.endsAt, s, 0, { ignoreShiftIds: acceptedShiftId ? [acceptedShiftId] : [] });
  if (mine.reason === 'overlap') return `${fmtName(s, sw.targetId)} já tem plantão nesse horário.`;
  const ac = acceptedShiftId ? s.shifts.find((x) => x.id === acceptedShiftId) : undefined;
  if (ac) {
    const hers = isAvailable(sw.requesterId, ac.startsAt, ac.endsAt, s, 0, { ignoreShiftIds: [rs.id] });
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
    swaps: s.swaps.map((x) => (x.id === swapId ? { ...x, status: 'accepted', acceptedShiftId: accepted, respondedAt } : x)),
    shifts: s.shifts.map((x) => {
      if (x.id === sw.requesterShiftId) return { ...x, assignedUserId: sw.targetId, status: 'swapped', swapRequestId: swapId };
      if (accepted && x.id === accepted) return { ...x, assignedUserId: sw.requesterId, status: 'swapped', swapRequestId: swapId };
      return x;
    }),
    notifications: [
      notif(sw.requesterId, 'swap_response', `Troca aceita por ${fmtName(s, sw.targetId)}`, `${fmtName(s, sw.targetId)} aceitou seu pedido de troca.`, '/trocas'),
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
    shifts: s.shifts.map((x) => (x.id === sw.requesterShiftId && x.swapRequestId === swapId ? { ...x, swapRequestId: undefined } : x)),
    notifications: [
      notif(notifyId, 'swap_response', status === 'rejected' ? `Troca recusada por ${fmtName(s, actor)}` : `Pedido de troca cancelado`, status === 'rejected' ? `${fmtName(s, actor)} recusou seu pedido de troca.` : `${fmtName(s, actor)} cancelou o pedido de troca.`, '/trocas'),
      ...s.notifications,
    ],
  };
}
export const rejectSwap = (s: MockState, swapId: string) => closeSwap(s, swapId, 'rejected');
export const cancelSwap = (s: MockState, swapId: string) => closeSwap(s, swapId, 'cancelled');

export interface MarkAbsenceInput { shiftId: string; type: AbsenceType; note?: string; attachmentName?: string }
export function markAbsence(s: MockState, id: string, input: MarkAbsenceInput): MockState {
  const shift = s.shifts.find((x) => x.id === input.shiftId);
  if (!shift) return s;
  const absence = { id, shiftId: shift.id, userId: shift.assignedUserId, type: input.type, note: input.note, attachmentName: input.attachmentName, createdAt: nowIso() };
  const managers = s.members.filter((m) => m.groupId === shift.groupId && m.role === 'manager' && m.userId !== shift.assignedUserId);
  const what = input.type === 'absence' ? 'marcou falta' : 'enviou atestado';
  return {
    ...s,
    absences: [...s.absences.filter((a) => a.shiftId !== shift.id), absence],
    shifts: s.shifts.map((x) => (x.id === shift.id ? { ...x, status: input.type === 'absence' ? 'absent' : 'medical_leave' } : x)),
    notifications: [
      ...managers.map((m) => notif(m.userId, 'absence', input.type === 'absence' ? 'Falta registrada' : 'Atestado enviado', `${fmtName(s, shift.assignedUserId)} ${what} em ${new Date(shift.startsAt).toLocaleDateString('pt-BR')}.`, '/gerente')),
      ...s.notifications,
    ],
  };
}

export interface AddPersonalEventInput { title: string; startsAt: string; endsAt: string; allDay?: boolean; source?: 'manual' | 'google' }
export function addPersonalEvent(s: MockState, id: string, input: AddPersonalEventInput): MockState {
  const ev: PersonalEvent = { id, userId: CURRENT_USER_ID, title: input.title, startsAt: input.startsAt, endsAt: input.endsAt, allDay: input.allDay ?? false, source: input.source ?? 'manual' };
  return { ...s, personalEvents: [...s.personalEvents, ev] };
}
export const removePersonalEvent = (s: MockState, id: string): MockState => ({ ...s, personalEvents: s.personalEvents.filter((e) => e.id !== id) });

export interface CreateExtraInput { groupId: string; startsAt: string; endsAt: string; period: Period; slots: number; note?: string; inviteUserIds?: string[] }
/** Cria a convocação. Sem inviteUserIds, convida todos os membros livres (exceto o criador). */
export function createExtra(s: MockState, id: string, input: CreateExtraInput): MockState {
  const ids = input.inviteUserIds ?? freeMembersForState(s, input.groupId, input.startsAt, input.endsAt).filter((m) => m.available && m.userId !== CURRENT_USER_ID).map((m) => m.userId);
  const extra: ExtraRequest = {
    id, groupId: input.groupId, createdBy: CURRENT_USER_ID, startsAt: input.startsAt, endsAt: input.endsAt, period: input.period,
    slots: input.slots, note: input.note, invites: ids.map((userId) => ({ userId, status: 'pending' as const })), createdAt: nowIso(),
  };
  const g = s.groups.find((x) => x.id === input.groupId);
  return {
    ...s,
    extras: [...s.extras, extra],
    notifications: [
      ...ids.map((userId) => notif(userId, 'extra_invite', 'Convite para plantão extra', `${fmtName(s, CURRENT_USER_ID)} convocou você para um extra ${input.period === 'day' ? 'diurno' : 'noturno'} em ${g?.name ?? 'seu grupo'} (${new Date(input.startsAt).toLocaleDateString('pt-BR')}).`, '/calendario')),
      ...s.notifications,
    ],
  };
}

/** O usuário já tem outro plantão sobreposto ao extra? */
export const extraOverlap = (s: MockState, ex: ExtraRequest, userId: string) =>
  isAvailable(userId, ex.startsAt, ex.endsAt, s, 0, { ignoreShiftIds: [`extra_${ex.id}_${userId}`] }).reason === 'overlap';

/** Responde ao convite. Aceitar cria Shift kind 'extra' (id `extra_<extraId>_<userId>`) se ainda houver vaga; recusar/voltar atrás remove-o. */
export function respondExtra(s: MockState, extraId: string, userId: string, status: ExtraInviteStatus): MockState {
  const ex = s.extras.find((x) => x.id === extraId);
  if (!ex || !ex.invites.some((i) => i.userId === userId)) return s;
  const shiftId = `extra_${extraId}_${userId}`;
  const taken = ex.invites.filter((i) => i.status === 'accepted' && i.userId !== userId).length;
  if (status === 'accepted' && taken >= ex.slots) return s; // vagas esgotadas
  if (status === 'accepted' && extraOverlap(s, ex, userId)) return s; // já tem plantão nesse horário
  let shifts = s.shifts.filter((x) => x.id !== shiftId);
  if (status === 'accepted') {
    shifts = [...shifts, { id: shiftId, groupId: ex.groupId, originalUserId: userId, assignedUserId: userId, startsAt: ex.startsAt, endsAt: ex.endsAt, period: ex.period, kind: 'extra', status: 'scheduled' }];
  }
  return {
    ...s,
    shifts,
    extras: s.extras.map((x) => (x.id === extraId ? { ...x, invites: x.invites.map((i) => (i.userId === userId ? { ...i, status } : i)) } : x)),
    notifications: status === 'pending' ? s.notifications : [
      notif(ex.createdBy, 'extra_response', status === 'accepted' ? `${fmtName(s, userId)} aceitou o extra` : `${fmtName(s, userId)} recusou o extra`, `Plantão extra de ${new Date(ex.startsAt).toLocaleDateString('pt-BR')} (${ex.period === 'day' ? 'diurno' : 'noturno'}).`, '/gerente/extra'),
      ...s.notifications,
    ],
  };
}

export const markNotificationRead = (s: MockState, id: string): MockState => ({ ...s, notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) });
export const markAllNotificationsRead = (s: MockState, userId: string): MockState => ({ ...s, notifications: s.notifications.map((n) => (n.userId === userId ? { ...n, read: true } : n)) });
export const updatePrefs = (s: MockState, patch: Partial<NotificationPrefs>): MockState => ({
  ...s,
  prefs: { ...s.prefs, ...patch },
  users: s.users.map((u) => (u.id === CURRENT_USER_ID ? { ...u, quietStart: patch.quietStart ?? u.quietStart, quietEnd: patch.quietEnd ?? u.quietEnd } : u)),
});
export const updateGroup = (s: MockState, groupId: string, patch: Partial<Omit<Group, 'id'>>): MockState => ({ ...s, groups: s.groups.map((g) => (g.id === groupId ? { ...g, ...patch } : g)) });
export const setMemberRole = (s: MockState, groupId: string, userId: string, role: Role): MockState => ({ ...s, members: s.members.map((m) => (m.groupId === groupId && m.userId === userId ? { ...m, role } : m)) });

