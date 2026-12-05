import { selectPersonalEvents } from '../agenda/api';
import { hhmmFromTime } from '../auth/profile';
import { now } from '../clock';
import { windowStart } from '../schedule/window';
import { supabaseBrowser } from '../supabase/client';
import type { Group, PatternDraft, Role } from '../types';
import type {
  GroupRow,
  InviteMatch,
  JoinRequestRow,
  MemberRow,
  PatternRequestRow,
  PatternRow,
  PersonRow,
  PersonalEventRow,
  RemoteSnapshot,
} from './rows';

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

const fail = (error: { message: string } | null): { ok: false; error: string } => ({
  ok: false,
  error: error?.message ?? 'Erro desconhecido.',
});

export interface CreateGroupInput {
  name: string;
  dayStart: string;
  nightStart: string;
  minStaffDay: number;
  minStaffNight: number;
  color?: string;
  /** Criador também faz plantão (padrão true). */
  onDuty?: boolean;
}

export type GroupPatch = Partial<
  Pick<
    Group,
    | 'name'
    | 'color'
    | 'dayStart'
    | 'nightStart'
    | 'minStaffDay'
    | 'minStaffNight'
    | 'minRestHours'
    | 'minChangeNoticeHours'
  >
>;

/** Patch no formato do `Group` do app → colunas snake_case permitidas para update (só as definidas entram). */
export function groupPatchToRow(patch: GroupPatch): Record<string, string | number> {
  const map: Record<keyof GroupPatch, string> = {
    name: 'name',
    color: 'color',
    dayStart: 'day_start',
    nightStart: 'night_start',
    minStaffDay: 'min_staff_day',
    minStaffNight: 'min_staff_night',
    minRestHours: 'min_rest_hours',
    minChangeNoticeHours: 'min_change_notice_hours',
  };
  const row: Record<string, string | number> = {};
  for (const key of Object.keys(map) as (keyof GroupPatch)[]) {
    const v = patch[key];
    if (v !== undefined) row[map[key]] = v;
  }
  return row;
}

/** Busca grupos, membros, pedidos de entrada, regras e pedidos de escala, perfis visíveis e compromissos pessoais (em paralelo). */
export async function fetchSnapshot(): Promise<ApiResult<RemoteSnapshot>> {
  const sb = supabaseBrowser();
  const [g, m, j, sp, pr, p, pe] = await Promise.all([
    sb.from('groups').select('*'),
    sb.from('group_members').select('group_id, user_id, role, on_duty'),
    sb.from('group_join_requests').select('*'),
    sb
      .from('schedule_patterns')
      .select('*')
      .or(`active.eq.true,ended_at.gte.${windowStart(now()).toISOString()}`),
    sb.from('pattern_requests').select('*'),
    sb.rpc('group_people'),
    selectPersonalEvents(windowStart(now()).toISOString()),
  ]);
  const error = g.error ?? m.error ?? j.error ?? sp.error ?? pr.error ?? p.error ?? pe.error;
  if (error) return fail(error);
  return {
    ok: true,
    data: {
      groups: (g.data ?? []) as GroupRow[],
      members: (m.data ?? []) as MemberRow[],
      joinRequests: (j.data ?? []) as JoinRequestRow[],
      patterns: (sp.data ?? []) as PatternRow[],
      patternRequests: (pr.data ?? []) as PatternRequestRow[],
      people: (p.data ?? []) as PersonRow[],
      personalEvents: (pe.data ?? []) as PersonalEventRow[],
    },
  };
}

interface InviteRow {
  id: string;
  name: string;
  color: string;
  member_count: number;
  manager_name: string | null;
  day_start: string;
  night_start: string;
  timezone: string;
}

export async function findGroupByInviteRemote(code: string): Promise<ApiResult<InviteMatch | null>> {
  const { data, error } = await supabaseBrowser().rpc('find_group_by_invite', { p_code: code });
  if (error) return fail(error);
  const r = ((data ?? []) as InviteRow[])[0];
  if (!r) return { ok: true, data: null };
  return {
    ok: true,
    data: {
      id: r.id,
      name: r.name,
      color: r.color,
      memberCount: r.member_count,
      managerName: r.manager_name,
      dayStart: hhmmFromTime(r.day_start, '07:00'),
      nightStart: hhmmFromTime(r.night_start, '19:00'),
      timezone: r.timezone,
    },
  };
}

async function callRpc<T>(fn: string, args: Record<string, unknown>): Promise<ApiResult<T>> {
  const { data, error } = await supabaseBrowser().rpc(fn, args);
  return error ? fail(error) : { ok: true, data: data as T };
}

export const createGroupRemote = (input: CreateGroupInput) =>
  callRpc<string>('create_group', {
    p_name: input.name,
    p_day_start: input.dayStart,
    p_night_start: input.nightStart,
    p_min_staff_day: input.minStaffDay,
    p_min_staff_night: input.minStaffNight,
    p_color: input.color ?? 'teal',
    p_on_duty: input.onDuty ?? true,
  });

export const requestJoinRemote = (code: string, pattern: PatternDraft) =>
  callRpc<string>('request_join', { p_code: code, p_pattern: pattern });

export const cancelJoinRemote = (id: string) => callRpc<null>('cancel_join_request', { p_id: id });

export const decideJoinRemote = (id: string, approve: boolean, note?: string) =>
  callRpc<null>('decide_join_request', { p_id: id, p_approve: approve, p_note: note ?? null });

/** Resposta de `request_pattern`: `applied` = o gerente aplicou direto; senão `id` é o do pedido. */
export interface RequestPatternReply {
  applied: boolean;
  id: string;
}

export const requestPatternRemote = (groupId: string, pattern: PatternDraft) =>
  callRpc<RequestPatternReply>('request_pattern', { p_group: groupId, p_pattern: pattern });

export const cancelPatternRemote = (id: string) => callRpc<null>('cancel_pattern_request', { p_id: id });

export const decidePatternRemote = (id: string, approve: boolean, note?: string) =>
  callRpc<null>('decide_pattern_request', { p_id: id, p_approve: approve, p_note: note ?? null });

/** `userId` é o uuid remoto (use `toRemoteUserId` antes de chamar). */
export const setMemberRoleRemote = (groupId: string, userId: string, role: Role) =>
  callRpc<null>('set_member_role', { p_group: groupId, p_user: userId, p_role: role });

export const setMyOnDutyRemote = (groupId: string, onDuty: boolean) =>
  callRpc<null>('set_my_on_duty', { p_group: groupId, p_on_duty: onDuty });

export async function updateGroupRemote(groupId: string, patch: GroupPatch): Promise<ApiResult<null>> {
  const { error } = await supabaseBrowser().from('groups').update(groupPatchToRow(patch)).eq('id', groupId);
  return error ? fail(error) : { ok: true, data: null };
}
