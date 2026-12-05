import { addDays, startOfDay } from 'date-fns';
import { isAvailable } from '../schedule/availability';
import { parseSlotDate, shiftRange, slotDateKey, sameSlot } from '../schedule/slots';
import type {
  ExtraOffer,
  ExtraSlot,
  LeaveRequest,
  MockState,
  PatternRequest,
  Period,
  PersonalEvent,
  Shift,
  User,
} from '../types';
import { groupById, staffingForDay, staffingLevel, swapById, type StaffingSlot } from './selectors';
import { now as clockNow } from '../clock';

const byRecent = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);

/** Pedidos de folga do usuário (mais recentes primeiro). */
export const leavesForUser = (s: MockState, userId: string): LeaveRequest[] =>
  s.leaves.filter((l) => l.userId === userId).sort(byRecent);
/** Ofertas de extra do usuário (mais recentes primeiro). */
export const extraOffersForUser = (s: MockState, userId: string): ExtraOffer[] =>
  s.extraOffers.filter((o) => o.userId === userId).sort(byRecent);

/** Pedidos de escala pendentes do grupo (mais recentes primeiro). */
export const pendingPatternRequestsForGroup = (s: MockState, groupId: string): PatternRequest[] =>
  s.patternRequests.filter((r) => r.groupId === groupId && r.status === 'pending').sort(byRecent);
/** Último pedido de escala pendente do usuário no grupo. */
export const patternRequestForUser = (s: MockState, userId: string, groupId: string): PatternRequest | undefined =>
  s.patternRequests
    .filter((r) => r.userId === userId && r.groupId === groupId && r.status === 'pending')
    .sort(byRecent)[0];

/** Pendências do gerente por grupo: folgas, ofertas e pedidos de escala aguardando decisão. */
export function pendingForGroup(s: MockState, groupId: string) {
  return {
    patterns: pendingPatternRequestsForGroup(s, groupId),
    leaves: s.leaves.filter((l) => l.groupId === groupId && l.status === 'pending').sort(byRecent),
    offers: s.extraOffers.filter((o) => o.groupId === groupId && o.status === 'pending').sort(byRecent),
  };
}
export const pendingCountForGroup = (s: MockState, groupId: string): number => {
  const p = pendingForGroup(s, groupId);
  return p.leaves.length + p.offers.length + p.patterns.length;
};

/** Histórico do grupo (já decididos ou cancelados), mais recentes primeiro. */
export function historyForGroup(s: MockState, groupId: string) {
  return {
    patterns: s.patternRequests.filter((r) => r.groupId === groupId && r.status !== 'pending').sort(byRecent),
    leaves: s.leaves.filter((l) => l.groupId === groupId && l.status !== 'pending').sort(byRecent),
    offers: s.extraOffers.filter((o) => o.groupId === groupId && o.status !== 'pending').sort(byRecent),
  };
}

/** Badge da aba "Pedidos" do membro: trocas recebidas + folgas e ofertas próprias aguardando o gerente. */
export function pendingRequestsForUser(s: MockState, userId: string): number {
  const swaps = s.swaps.filter((w) => w.status === 'pending' && w.targetId === userId).length;
  const leaves = s.leaves.filter((l) => l.userId === userId && l.status === 'pending').length;
  const offers = s.extraOffers.filter((o) => o.userId === userId && o.status === 'pending').length;
  const patterns = s.patternRequests.filter((r) => r.userId === userId && r.status === 'pending').length;
  return swaps + leaves + offers + patterns;
}

/** O plantão tem um pedido de folga pendente? */
export const hasPendingLeave = (s: MockState, shiftId: string): boolean =>
  s.leaves.some((l) => l.status === 'pending' && l.shiftIds.includes(shiftId));

/** Lotação atual do turno de um plantão (dia/período em que ele começa). */
export function slotStaffing(s: MockState, shift: Pick<Shift, 'groupId' | 'startsAt' | 'period'>): StaffingSlot {
  return staffingForDay(s, shift.groupId, new Date(shift.startsAt))[shift.period];
}

export interface LeaveImpact {
  shift: Shift;
  before: StaffingSlot;
  after: StaffingSlot;
  /** Depois da folga o turno fica abaixo do mínimo. */
  belowMin: boolean;
}
/** Como fica a lotação de cada turno do pedido se a folga for aprovada (ex.: 3/3 -> 2/3). */
export function staffingIfLeave(s: MockState, leave: LeaveRequest): LeaveImpact[] {
  return leave.shiftIds.flatMap((id) => {
    const shift = s.shifts.find((x) => x.id === id);
    if (!shift) return [];
    const before = slotStaffing(s, shift);
    const counted = shift.status === 'scheduled' || shift.status === 'swapped';
    const count = Math.max(0, before.count - (counted ? 1 : 0));
    const after = { count, min: before.min, level: staffingLevel(count, before.min) };
    return [{ shift, before, after, belowMin: count < before.min }];
  });
}

export interface SlotNeed extends StaffingSlot {
  /** O turno está abaixo do mínimo: precisa de gente. */
  needsPeople: boolean;
  /** Quantas pessoas faltam para o mínimo. */
  missing: number;
}
/** Necessidade do turno `date` (yyyy-MM-dd) + `period`: está abaixo do mínimo? */
export function slotNeed(s: MockState, groupId: string, slot: ExtraSlot): SlotNeed {
  const date = parseSlotDate(slot.date) ?? new Date(NaN);
  const st = staffingForDay(s, groupId, date)[slot.period];
  return { ...st, needsPeople: st.count < st.min, missing: Math.max(0, st.min - st.count) };
}

export interface ExtraOpportunity extends ExtraSlot {
  start: Date;
  end: Date;
  need: SlotNeed;
  /** Encostado em outro plantão dele: aceitar emenda com outro plantão (24h). */
  double: boolean;
  /** Compromissos pessoais dele no mesmo horário: só aviso, não bloqueia (V-04). */
  personal: PersonalEvent[];
}
/**
 * Turnos dos próximos `days` dias em que o usuário pode oferecer extra no grupo: futuros, sem sobreposição
 * (nem falta) e ainda sem oferta pendente dele. Compromisso pessoal não tira o turno da lista, só vira aviso (V-04). Cada um traz a necessidade do turno.
 */
export function extraOpportunities(
  s: MockState,
  q: { userId: string; groupId: string; now?: Date; days?: number },
): ExtraOpportunity[] {
  const { userId, groupId, now = clockNow(), days = 30 } = q;
  const group = groupById(s, groupId);
  if (!group) return [];
  const offered = s.extraOffers
    .filter((o) => o.userId === userId && o.groupId === groupId && o.status === 'pending')
    .flatMap((o) => o.slots);
  const out: ExtraOpportunity[] = [];
  for (let i = 0; i < days; i++) {
    const date = slotDateKey(addDays(startOfDay(now), i));
    for (const period of ['day', 'night'] as Period[]) {
      const slot = { date, period };
      const range = shiftRange(group, date, period);
      if (!range || range.start <= now || offered.some((o) => sameSlot(o, slot))) continue;
      const av = isAvailable({ userId, startsAt: range.start, endsAt: range.end }, s, { includePersonal: true });
      if (!av.ok) continue;
      out.push({
        ...slot,
        start: range.start,
        end: range.end,
        need: slotNeed(s, groupId, slot),
        double: !!av.warnings?.includes('double'),
        personal: av.personalConflicts ?? [],
      });
    }
  }
  return out;
}

/** Ofertas pendentes que incluem o turno (para o gerente chamar quem já se ofereceu). */
export function volunteersFor(s: MockState, groupId: string, slot: ExtraSlot): ExtraOffer[] {
  return s.extraOffers
    .filter((o) => o.groupId === groupId && o.status === 'pending' && o.slots.some((x) => sameSlot(x, slot)))
    .sort(byRecent);
}

/** Trocas pendentes de um plantão (usado para esconder "Pedir folga" quando há pedido de troca em aberto). */
export const hasPendingSwap = (s: MockState, shift: Shift): boolean =>
  !!shift.swapRequestId && swapById(s, shift.swapRequestId)?.status === 'pending';

/** Gerentes do grupo (para "Aguardando aprovação de Fulano"). */
export const managersOfGroup = (s: MockState, groupId: string): User[] =>
  s.members
    .filter((m) => m.groupId === groupId && m.role === 'manager' && m.status !== 'pending')
    .flatMap((m) => s.users.filter((u) => u.id === m.userId));

export interface OfferSlotInfo {
  slot: ExtraSlot;
  need: SlotNeed;
  /** Ainda livre para quem se ofereceu (pode ter ficado ocupado depois da oferta). */
  free: boolean;
  /** Aprovar emenda plantões (sem dizer onde está o outro plantão). */
  double: boolean;
}
/** Situação atual de cada turno de uma oferta: necessidade do turno, se segue livre e se emendaria plantões. */
export function offerSlotsInfo(s: MockState, offer: ExtraOffer): OfferSlotInfo[] {
  const group = groupById(s, offer.groupId);
  return offer.slots.map((slot) => {
    const range = group ? shiftRange(group, slot.date, slot.period) : null;
    const av = range ? isAvailable({ userId: offer.userId, startsAt: range.start, endsAt: range.end }, s) : undefined;
    return {
      slot,
      need: slotNeed(s, offer.groupId, slot),
      free: !!av?.ok,
      double: !!av?.warnings?.includes('double'),
    };
  });
}
