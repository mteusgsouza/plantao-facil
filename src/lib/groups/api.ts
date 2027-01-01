import { selectPersonalEvents } from '../agenda/api';
import { hhmmFromTime } from '../auth/profile';
import { now } from '../clock';
import { windowStart } from '../schedule/window';
import { supabaseBrowser } from '../supabase/client';
import type { Group, PatternDraft, Role } from '../types';
import { selectLeaveRequests, selectShiftAbsences } from './absencesApi';
import { allRows } from './allRows';
import { selectExtraOffers, selectExtraShifts } from './extrasApi';
import { selectNotificationPrefs, selectNotifications } from './notificationsApi';
import { selectPersonalContacts, selectPersonalSwaps, selectPersonalVacations } from './personalApi';
import { callRpc, fail, type ApiResult } from './rpc';
import { expireSwapRequestsRemote, selectShiftOverrides, selectSwapRequests } from './swapsApi';
import type {
  ExtraOfferRow,
  ExtraShiftRow,
  GroupRow,
  InviteMatch,
  JoinRequestRow,
  LeaveRequestRow,
  MemberRow,
  NotificationPrefsRow,
  NotificationRow,
  PersonalContactRow,
  PersonalVacationRow,
  PersonalSwapRow,
  PatternRequestRow,
  PatternRow,
  PersonRow,
  PersonalEventRow,
  RemoteSnapshot,
  ShiftAbsenceRow,
  ShiftOverrideRow,
  SwapRequestRow,
} from './rows';

export type { ApiResult } from './rpc';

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

/**
 * Busca grupos, membros, pedidos de entrada, regras e pedidos de escala, perfis visíveis, compromissos pessoais,
 * plantões trocados (com a cadeia permitida), pedidos de troca, faltas/atestados, pedidos de folga, extras, ofertas de extra, notificações vencidas, preferências de aviso, contatos pessoais e trocas pessoais (em paralelo).
 * `from` antecipa o que monta os plantões (regras, trocas, faltas, extras) e os compromissos, para abrir meses antigos
 * (A-12); pedidos e notificações seguem na janela padrão.
 */
export async function fetchSnapshot(from: Date = windowStart(now())): Promise<ApiResult<RemoteSnapshot>> {
  const sb = supabaseBrowser();
  const since = from.toISOString();
  const recent = windowStart(now()).toISOString();
  void expireSwapRequestsRemote();
  const [g, m, j, sp, pr, p, pe, ov, sw, ab, lv, ex, eo, nt, np, pc, ps, pv] = await Promise.all([
    sb.from('groups').select('*'),
    sb.from('group_members').select('group_id, user_id, role, on_duty'),
    sb.from('group_join_requests').select('*'),
    sb.from('schedule_patterns').select('*').or(`active.eq.true,ended_at.gte.${since}`),
    sb.from('pattern_requests').select('*'),
    sb.rpc('group_people'),
    allRows((a, b) => selectPersonalEvents(since).order('id').range(a, b)),
    allRows((a, b) => selectShiftOverrides(since).order('id').range(a, b)),
    selectSwapRequests(recent),
    allRows((a, b) => selectShiftAbsences(since).order('shift_id').range(a, b)),
    selectLeaveRequests(recent),
    allRows((a, b) => selectExtraShifts(since).order('id').range(a, b)),
    selectExtraOffers(recent),
    selectNotifications(recent),
    selectNotificationPrefs(),
    selectPersonalContacts(),
    selectPersonalSwaps(),
    selectPersonalVacations(),
  ]);
  const failed = [g, m, j, sp, pr, p, pe, ov, sw, ab, lv, ex, eo, nt, np, pc, ps, pv].find((r) => r.error);
  if (failed) return fail(failed.error);
  const rows = <T>(r: { data: unknown }) => (r.data ?? []) as T[];
  return {
    ok: true,
    data: {
      since,
      groups: rows<GroupRow>(g),
      members: rows<MemberRow>(m),
      joinRequests: rows<JoinRequestRow>(j),
      patterns: rows<PatternRow>(sp),
      patternRequests: rows<PatternRequestRow>(pr),
      people: rows<PersonRow>(p),
      personalEvents: rows<PersonalEventRow>(pe),
      overrides: rows<ShiftOverrideRow>(ov),
      swapRequests: rows<SwapRequestRow>(sw),
      absences: rows<ShiftAbsenceRow>(ab),
      leaves: rows<LeaveRequestRow>(lv),
      extras: rows<ExtraShiftRow>(ex),
      extraOffers: rows<ExtraOfferRow>(eo),
      notifications: rows<NotificationRow>(nt),
      notificationPrefs: (np.data as NotificationPrefsRow | null) ?? null,
      personalContacts: rows<PersonalContactRow>(pc),
      personalSwaps: rows<PersonalSwapRow>(ps),
      personalVacations: rows<PersonalVacationRow>(pv),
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
