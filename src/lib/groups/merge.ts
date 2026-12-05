import { hhmmFromTime } from '../auth/profile';
import { createPattern } from '../mock/actions/patterns';
import { CURRENT_USER_ID } from '../mock/seed';
import type { Group, GroupColor, GroupMember, MockState, PatternRequest, User } from '../types';
import { toLocalUserId } from './ids';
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
    inviteCode: r.invite_code,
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

function toRequest(r: JoinRequestRow, authUserId: string): PatternRequest {
  return {
    id: r.id,
    userId: toLocalUserId(r.user_id, authUserId),
    groupId: r.group_id,
    kind: 'join',
    pattern: r.pattern,
    status: r.status,
    createdAt: r.created_at,
    decidedAt: r.decided_at ?? undefined,
    decidedBy: r.decided_by ? toLocalUserId(r.decided_by, authUserId) : undefined,
    note: r.note ?? undefined,
  };
}

/** Upsert dos perfis visíveis em `users` (o usuário logado, `u1`, só ganha a foto se vier). */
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
          ? { ...cur, avatarUrl: p.avatar_url ?? cur.avatarUrl }
          : { ...cur, name, avatarUrl: p.avatar_url ?? undefined };
    } else
      out.push({ id, name, email: '', avatarUrl: p.avatar_url ?? undefined, quietStart: '22:00', quietEnd: '06:00' });
  }
  return out;
}

/**
 * Mescla o snapshot remoto (grupos, membros, pedidos de entrada e perfis) no estado do mock. Pura e idempotente:
 * primeiro remove o que veio da mesclagem anterior (grupos `remote`, seus membros e pedidos `join`), depois aplica.
 * O usuário logado vira `CURRENT_USER_ID`. Pedido aprovado do próprio usuário gera a escala local (`jr-<id>`).
 */
export function mergeRemote(state: MockState, snap: RemoteSnapshot, authUserId: string): MockState {
  const oldRemote = new Set(state.groups.filter((g) => g.remote).map((g) => g.id));
  const groups = [...state.groups.filter((g) => !g.remote), ...snap.groups.map(toGroup)];
  const requests = snap.joinRequests.map((r) => toRequest(r, authUserId));
  const members: GroupMember[] = [
    ...state.members.filter((m) => !oldRemote.has(m.groupId)),
    ...snap.members.map((m) => ({
      groupId: m.group_id,
      userId: toLocalUserId(m.user_id, authUserId),
      role: m.role,
      status: 'active' as const,
      onDuty: m.on_duty,
    })),
    ...requests
      .filter((r) => r.status === 'pending')
      .map((r) => ({ groupId: r.groupId, userId: r.userId, role: 'member' as const, status: 'pending' as const })),
  ];
  let next: MockState = {
    ...state,
    users: mergeUsers(state.users, snap.people, authUserId),
    groups,
    members,
    patternRequests: [
      ...state.patternRequests.filter((r) => !(r.kind === 'join' && oldRemote.has(r.groupId))),
      ...requests,
    ],
  };
  for (const r of requests) {
    const patternId = `jr-${r.id}`;
    if (r.status !== 'approved' || r.userId !== CURRENT_USER_ID || next.patterns.some((p) => p.id === patternId))
      continue;
    next = createPattern(next, patternId, { ...r.pattern, userId: CURRENT_USER_ID, groupId: r.groupId });
  }
  return next;
}
