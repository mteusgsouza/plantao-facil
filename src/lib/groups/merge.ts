import { mergePersonalEvents } from '../agenda/personalEvents';
import { hhmmFromTime } from '../auth/profile';
import { now as clockNow } from '../clock';
import { windowStart } from '../schedule/window';
import { CURRENT_USER_ID } from '../mock/emptyState';
import type { Group, GroupColor, GroupMember, MockState, PatternRequest, User } from '../types';
import { toLocalUserId } from './ids';
import { applyAbsenceTypes, mergeAbsences } from './mergeAbsences';
import { mergeExtras } from './mergeExtras';
import { mergeNotifications, toPrefs } from './mergeNotifications';
import { applyPersonalReceived, toContact, toPersonalSwap, toVacation } from './mergePersonal';
import { mergeSchedules } from './mergeSchedules';
import { isRemoteShiftId, markPendingSwaps, toSwapRequest } from './mergeTransfers';
import type { GroupRow, InviteMatch, JoinRequestRow, PersonRow, RemoteSnapshot } from './rows';

const COLORS: GroupColor[] = ['teal', 'rose', 'violet', 'sky', 'lime', 'orange'];

const toColor = (c: string): GroupColor => (COLORS.includes(c as GroupColor) ? (c as GroupColor) : 'teal');

/** Grupo provisório a partir do convite (antes de a pessoa ser membro), para o assistente de escala. */
export function groupFromInvite(match: InviteMatch): Group {
  return {
    id: match.id,
    color: toColor(match.color),
    name: match.name,
    timezone: match.timezone,
    dayStart: match.dayStart,
    nightStart: match.nightStart,
    minStaffDay: 0,
    minStaffNight: 0,
    minRestHours: 0,
    minChangeNoticeHours: 48,
    remote: true,
  };
}

function toGroup(r: GroupRow): Group {
  return {
    id: r.id,
    color: toColor(r.color),
    name: r.name,
    inviteCode: r.invite_code ?? undefined,
    ...(r.kind === 'personal' ? { personal: true } : {}),
    timezone: r.timezone,
    dayStart: hhmmFromTime(r.day_start, '07:00'),
    nightStart: hhmmFromTime(r.night_start, '19:00'),
    minStaffDay: r.min_staff_day,
    minStaffNight: r.min_staff_night,
    minRestHours: r.min_rest_hours,
    minChangeNoticeHours: r.min_change_notice_hours,
    remote: true,
  };
}

function toRequest(r: JoinRequestRow, kind: PatternRequest['kind'], authUserId: string): PatternRequest {
  return {
    id: r.id,
    userId: toLocalUserId(r.user_id, authUserId),
    groupId: r.group_id,
    kind,
    pattern: r.pattern,
    status: r.status,
    createdAt: r.created_at,
    decidedAt: r.decided_at ?? undefined,
    decidedBy: r.decided_by ? toLocalUserId(r.decided_by, authUserId) : undefined,
    note: r.note ?? undefined,
  };
}

/** Upsert dos perfis visíveis em `users` (o usuário logado, `u1`, ganha nome e foto do perfil; sem nome mantém o atual). */
function mergeUsers(users: User[], people: PersonRow[], authUserId: string): User[] {
  const out = [...users];
  for (const p of people) {
    const id = toLocalUserId(p.id, authUserId);
    const name = p.full_name?.trim() || 'Sem nome';
    const i = out.findIndex((u) => u.id === id);
    if (i >= 0) {
      const cur = out[i];
      out[i] =
        id === CURRENT_USER_ID
          ? { ...cur, name: p.full_name?.trim() || cur.name, avatarUrl: p.avatar_url ?? cur.avatarUrl }
          : { ...cur, name, avatarUrl: p.avatar_url ?? undefined };
    } else
      out.push({ id, name, email: '', avatarUrl: p.avatar_url ?? undefined, quietStart: '22:00', quietEnd: '06:00' });
  }
  return out;
}

/**
 * Mescla o snapshot remoto (grupos, membros, pedidos, regras de escala e perfis) no estado do mock. Pura e
 * idempotente: primeiro remove o que veio da mesclagem anterior (grupos `remote`, seus membros, pedidos, regras e
 * plantões gerados), depois aplica. O usuário logado vira `CURRENT_USER_ID`. Os plantões são gerados das regras do
 * banco (`mergeSchedules`) e os plantões trocados e os pedidos de troca também (A-14); faltas, atestados e pedidos de
 * folga de grupo real também (A-15, `mergeAbsences`); extras, plantões extra e ofertas de extra também (A-16,
 * `mergeExtras`); trocas, faltas, folgas e extras locais de grupo real são descartados (T-08). Os compromissos do usuário vêm do
 * banco (`mergePersonalEvents`, A-13), com os locais ainda não enviados preservados. As notificações vencidas e as preferências
 * de aviso também vêm do banco (A-17); as notificações locais ficam.
 */
export function mergeRemote(state: MockState, snap: RemoteSnapshot, authUserId: string, now?: Date): MockState {
  const oldRemote = new Set(state.groups.filter((g) => g.remote).map((g) => g.id));
  const groups = [...state.groups.filter((g) => !g.remote), ...snap.groups.map(toGroup)];
  const joins = snap.joinRequests.map((r) => toRequest(r, 'join', authUserId));
  const changes = snap.patternRequests.map((r) => toRequest(r, 'change', authUserId));
  const isRemote = (groupId: string) => oldRemote.has(groupId) || snap.groups.some((g) => g.id === groupId);
  const members: GroupMember[] = [
    ...state.members.filter((m) => !oldRemote.has(m.groupId)),
    ...snap.members.map((m) => ({
      groupId: m.group_id,
      userId: toLocalUserId(m.user_id, authUserId),
      role: m.role,
      status: 'active' as const,
      onDuty: m.on_duty,
    })),
    ...joins
      .filter((r) => r.status === 'pending')
      .map((r) => ({ groupId: r.groupId, userId: r.userId, role: 'member' as const, status: 'pending' as const })),
  ];
  const schedules = mergeSchedules({
    state,
    snap,
    groups: groups.filter((g) => g.remote),
    oldRemote,
    authUserId,
    now,
  });
  // Pedidos de troca de grupo real vêm do banco; os locais desses plantões (nunca vistos pelo colega) saem.
  const swaps = [
    ...state.swaps.filter((w) => !isRemoteShiftId(w.requesterShiftId)),
    ...(snap.swapRequests ?? []).map((r) => toSwapRequest(r, authUserId, now ?? clockNow())),
  ];
  const { absences, leaves } = mergeAbsences(state, snap, authUserId, isRemote);
  const { extras, extraOffers, extraShifts } = mergeExtras(state, snap, authUserId, isRemote);
  // Escala pessoal (P-09): o plantão recebido numa troca pessoal é gravado como extra, mas não é extra de ninguém.
  const personalIds = new Set(snap.groups.filter((g) => g.kind === 'personal').map((g) => g.id));
  const personalSwaps = snap.personalSwaps
    ? snap.personalSwaps.map((r) => toPersonalSwap(r, authUserId))
    : state.personalSwaps;
  return {
    ...state,
    users: mergeUsers(state.users, snap.people, authUserId),
    groups,
    members,
    patterns: schedules.patterns,
    shifts: applyPersonalReceived(
      [...markPendingSwaps(applyAbsenceTypes(schedules.shifts, absences), swaps), ...extraShifts],
      personalSwaps,
    ),
    swaps,
    absences,
    leaves,
    extras: extras.filter((x) => !personalIds.has(x.groupId)),
    extraOffers,
    personalEvents: mergePersonalEvents({
      local: state.personalEvents,
      rows: snap.personalEvents,
      authUserId,
      from: snap.since ? new Date(snap.since) : windowStart(now ?? clockNow()),
    }),
    patternRequests: [...state.patternRequests.filter((r) => !isRemote(r.groupId)), ...joins, ...changes],
    contacts: snap.personalContacts ? snap.personalContacts.map(toContact) : state.contacts,
    vacations: snap.personalVacations ? snap.personalVacations.map(toVacation) : state.vacations,
    personalSwaps,
    notifications: mergeNotifications(state.notifications, snap.notifications),
    prefs: toPrefs(state.prefs, snap.notificationPrefs),
  };
}
