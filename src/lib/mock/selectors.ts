import { endOfDay, endOfMonth, isSameMonth, startOfDay, startOfMonth } from 'date-fns';
import { isRemoteExtraShiftId } from '../groups/mergeExtras';
import { isAvailable } from '../schedule/availability';
import { adjacentShifts } from '../schedule/doubles';
import type {
  Group,
  GroupMember,
  Period,
  MockState,
  PersonalEvent,
  Role,
  Shift,
  StaffingLevel,
  SwapRequest,
  User,
} from '../types';
import { now as clockNow } from '../clock';

const t = (d: Date | string) => (typeof d === 'string' ? new Date(d) : d).getTime();
const WORKING = new Set(['scheduled', 'swapped']);

export const userById = (state: MockState, id: string): User | undefined => state.users.find((u) => u.id === id);
export const groupById = (state: MockState, id: string): Group | undefined => state.groups.find((g) => g.id === id);
export const shiftById = (state: MockState, id: string): Shift | undefined => state.shifts.find((s) => s.id === id);
export const swapById = (state: MockState, id: string): SwapRequest | undefined => state.swaps.find((s) => s.id === id);

/** Membro ativo (sem `status` = ativo). Quem aguarda aprovação do gerente não conta em nenhuma lista. */
export const isActiveMember = (m: GroupMember): boolean => m.status !== 'pending';

/** Faz plantão no grupo (G-09): sem `onDuty` = sim. Só gerente pode ser "Só gestão". */
export const isOnDuty = (m: GroupMember): boolean => m.onDuty !== false;

export const groupsForUser = (state: MockState, userId: string): Group[] =>
  state.members
    .filter((m) => m.userId === userId && isActiveMember(m))
    .map((m) => groupById(state, m.groupId))
    .filter((g): g is Group => !!g);
/** Só os grupos de equipe (fora as escalas pessoais, P-09): seletor do topo, escala do grupo, gerente. */
export const teamGroupsForUser = (state: MockState, userId: string): Group[] =>
  groupsForUser(state, userId).filter((g) => !g.personal);
/** As escalas pessoais da pessoa (P-09), mais antigas primeiro (a ordem do banco). */
export const personalGroupsForUser = (state: MockState, userId: string): Group[] =>
  groupsForUser(state, userId).filter((g) => g.personal);
/** O grupo é uma escala pessoal? (false se não existir) */
export const isPersonalGroupId = (state: MockState, groupId: string): boolean => !!groupById(state, groupId)?.personal;
export const membersOfGroup = (state: MockState, groupId: string): (GroupMember & { user: User })[] =>
  state.members
    .filter((m) => m.groupId === groupId && isActiveMember(m))
    .flatMap((m) => {
      const user = userById(state, m.userId);
      return user ? [{ ...m, user }] : [];
    });
/** Membros ativos que fazem plantão (fora quem só gerencia): candidatos, colegas, relatório. */
export const dutyMembersOfGroup = (state: MockState, groupId: string): (GroupMember & { user: User })[] =>
  membersOfGroup(state, groupId).filter(isOnDuty);
/** A pessoa faz plantão neste grupo? (false se só gerencia ou se não é membro ativo) */
export const isOnDutyIn = (state: MockState, groupId: string, userId: string): boolean => {
  const m = state.members.find((x) => x.groupId === groupId && x.userId === userId && isActiveMember(x));
  return !!m && isOnDuty(m);
};
/** Grupos de equipe do usuário em que ele faz plantão (a escala pessoal não entra). */
export const dutyGroupsForUser = (state: MockState, userId: string): Group[] =>
  teamGroupsForUser(state, userId).filter((g) => isOnDutyIn(state, g.id, userId));
export const roleIn = (state: MockState, groupId: string, userId: string): Role | undefined =>
  state.members.find((m) => m.groupId === groupId && m.userId === userId && isActiveMember(m))?.role;

const byStart = (a: Shift, b: Shift) => t(a.startsAt) - t(b.startsAt);

export interface ShiftsRange {
  from: Date;
  to: Date;
  groupId?: string;
}
/** Plantões ATRIBUÍDOS a userId que se sobrepõem a [from, to) (todos os status), ordenados. groupId opcional. */
export function shiftsForUser(state: MockState, userId: string, range: ShiftsRange): Shift[] {
  const { from, to, groupId } = range;
  return state.shifts
    .filter(
      (s) =>
        s.assignedUserId === userId &&
        (!groupId || s.groupId === groupId) &&
        t(s.startsAt) < to.getTime() &&
        t(s.endsAt) > from.getTime(),
    )
    .sort(byStart);
}

/** Plantões do grupo que COMEÇAM no dia `date` (um noturno 19h–07h pertence ao dia em que começa). */
export function shiftsForGroupDay(state: MockState, groupId: string, date: Date): Shift[] {
  const a = startOfDay(date).getTime();
  const b = endOfDay(date).getTime();
  return state.shifts.filter((s) => s.groupId === groupId && t(s.startsAt) >= a && t(s.startsAt) <= b).sort(byStart);
}

export interface StaffingSlot {
  count: number;
  min: number;
  level: StaffingLevel;
}
export interface DayStaffing {
  day: StaffingSlot;
  night: StaffingSlot;
}

/** ok: count >= min; warn: count == min-1; critical: count <= min-2. Conta apenas status scheduled/swapped. */
export function staffingLevel(count: number, min: number): StaffingLevel {
  if (count >= min) return 'ok';
  return count >= min - 1 ? 'warn' : 'critical';
}
export function staffingForDay(state: MockState, groupId: string, date: Date): DayStaffing {
  const g = groupById(state, groupId);
  const shifts = shiftsForGroupDay(state, groupId, date).filter((s) => WORKING.has(s.status));
  const slot = (period: 'day' | 'night', min: number): StaffingSlot => {
    const count = shifts.filter((s) => s.period === period).length;
    return { count, min, level: staffingLevel(count, min) };
  };
  return { day: slot('day', g?.minStaffDay ?? 0), night: slot('night', g?.minStaffNight ?? 0) };
}

/**
 * Emenda que aceitar o horário formaria. Privacidade entre hospitais: `adjacentPeriod` (turno do plantão vizinho)
 * só vem preenchido quando TODOS os vizinhos são do mesmo grupo; com vizinho de outro grupo o gerente só fica
 * sabendo que a pessoa "está disponível para emendar" (sem grupo, turno nem horário).
 */
export interface FreeMemberDouble {
  sameGroup: boolean;
  adjacentPeriod?: Period;
}
export interface FreeMember {
  user: User;
  role: Role;
  available: boolean;
  /** Disponível, mas o horário encosta (fim == início) em um plantão já escalado: aceitar emenda com outro plantão. */
  double?: FreeMemberDouble;
}
function doubleOf(state: MockState, groupId: string, slot: Parameters<typeof adjacentShifts>[1]) {
  const near = adjacentShifts(state.shifts, slot);
  const first = near[0];
  if (!first) return undefined;
  const sameGroup = near.every((x) => x.groupId === groupId);
  return sameGroup ? { sameGroup, adjacentPeriod: first.period } : { sameGroup };
}
/** Membros do grupo e se estão livres em [startsAt, endsAt). Não expõe o motivo (privacidade da agenda pessoal). */
export function freeMembersFor(
  state: MockState,
  groupId: string,
  startsAt: Date | string,
  endsAt: Date | string,
): FreeMember[] {
  const g = groupById(state, groupId);
  const rest = g?.minRestHours ?? 11;
  return dutyMembersOfGroup(state, groupId).map((m) => {
    const slot = { userId: m.userId, startsAt, endsAt };
    const r = isAvailable(slot, state, { minRestHours: rest });
    const double = r.ok && r.warnings?.includes('double') ? doubleOf(state, groupId, slot) : undefined;
    return { user: m.user, role: m.role, available: r.ok, ...(double ? { double } : {}) };
  });
}

export interface MonthlyStats {
  /** previstos: plantões atribuídos ao usuário no mês (scheduled/swapped) */
  scheduled: number;
  /** realizados: previstos que já terminaram até `now` */
  done: number;
  /** horas previstas */
  hours: number;
  /** horas realizadas até `now` */
  doneHours: number;
  /** plantões do usuário (início no mês) cedidos a outro por troca */
  swapsGiven: number;
  /** plantões de outros assumidos por troca */
  swapsReceived: number;
  extras: number;
  absences: number;
  medicalCertificates: number;
  /** folgas aprovadas (plantões `day_off`): não contam como realizados nem como falta */
  daysOff: number;
}
export interface MonthlyStatsQuery {
  userId: string;
  groupId?: string;
  month: Date;
  /** Padrão: o relógio central. */
  now?: Date;
}
export function monthlyStats(state: MockState, query: MonthlyStatsQuery): MonthlyStats {
  const { userId, groupId, month, now = clockNow() } = query;
  const a = startOfMonth(month).getTime();
  const b = endOfMonth(month).getTime();
  const inMonth = (s: Shift) => t(s.startsAt) >= a && t(s.startsAt) <= b && (!groupId || s.groupId === groupId);
  const mine = state.shifts.filter((s) => s.assignedUserId === userId && inMonth(s));
  const working = mine.filter((s) => WORKING.has(s.status));
  const hrs = (s: Shift) => (t(s.endsAt) - t(s.startsAt)) / 3_600_000;
  const done = working.filter((s) => t(s.endsAt) <= now.getTime());
  return {
    scheduled: working.length,
    done: done.length,
    hours: working.reduce((n, s) => n + hrs(s), 0),
    doneHours: done.reduce((n, s) => n + hrs(s), 0),
    swapsGiven: state.shifts.filter(
      (s) =>
        s.originalUserId === userId &&
        s.assignedUserId !== userId &&
        s.kind === 'regular' &&
        s.status === 'swapped' &&
        inMonth(s),
    ).length,
    swapsReceived: mine.filter((s) => s.originalUserId !== userId && s.kind === 'regular' && s.status === 'swapped')
      .length,
    extras: mine.filter((s) => s.kind === 'extra' && WORKING.has(s.status)).length,
    absences: mine.filter((s) => s.status === 'absent').length,
    medicalCertificates: mine.filter((s) => s.status === 'medical_leave').length,
    daysOff: mine.filter((s) => s.status === 'day_off').length,
  };
}

/**
 * Plantões do alvo (mesmo grupo, mesmo mês do plantão do solicitante, futuros, scheduled) que o solicitante
 * consegue cobrir (sem sobreposição/descanso/evento pessoal, desconsiderando o plantão que ele cederia).
 */
export function swapCandidates(
  state: MockState,
  requesterShiftId: string,
  targetUserId: string,
  now: Date = clockNow(),
): Shift[] {
  const mine = shiftById(state, requesterShiftId);
  if (!mine) return [];
  const g = groupById(state, mine.groupId);
  const rest = g?.minRestHours ?? 11;
  const month = new Date(mine.startsAt);
  return state.shifts
    .filter(
      (s) =>
        s.assignedUserId === targetUserId &&
        s.groupId === mine.groupId &&
        s.status === 'scheduled' &&
        !isRemoteExtraShiftId(s.id) &&
        isSameMonth(new Date(s.startsAt), month) &&
        t(s.startsAt) > now.getTime() &&
        s.id !== mine.id,
    )
    .filter(
      (s) =>
        isAvailable({ userId: mine.assignedUserId, startsAt: s.startsAt, endsAt: s.endsAt }, state, {
          minRestHours: rest,
          ignoreShiftIds: [mine.id],
        }).ok,
    )
    .sort(byStart);
}

export const personalEventsForUser = (state: MockState, userId: string, from: Date, to: Date): PersonalEvent[] =>
  state.personalEvents
    .filter((e) => e.userId === userId && t(e.startsAt) < to.getTime() && t(e.endsAt) > from.getTime())
    .sort((a, b) => t(a.startsAt) - t(b.startsAt));

/** Trocas pendentes que exigem resposta do usuário (badge de "Trocas"). */
export const pendingSwapsForUser = (state: MockState, userId: string): SwapRequest[] =>
  state.swaps.filter((s) => s.status === 'pending' && s.targetId === userId);
export const unreadNotifications = (state: MockState, userId: string, now: Date = clockNow()) =>
  state.notifications.filter((n) => n.userId === userId && !n.read && t(n.sendAt) <= now.getTime());
