import type { PatternDraft } from '../types';

/** Linhas como chegam do Supabase (colunas snake_case; `time` como "HH:mm:ss"). */
export interface GroupRow {
  id: string;
  name: string;
  color: string;
  invite_code: string;
  timezone: string;
  day_start: string;
  night_start: string;
  min_staff_day: number;
  min_staff_night: number;
  min_rest_hours: number;
  min_change_notice_hours: number;
}
export interface MemberRow {
  group_id: string;
  user_id: string;
  role: 'member' | 'manager';
  on_duty: boolean;
}
export interface JoinRequestRow {
  id: string;
  group_id: string;
  user_id: string;
  pattern: PatternDraft;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  note: string | null;
  created_at: string;
  decided_at: string | null;
  decided_by: string | null;
}
/** Pedido de mudança/cadastro de escala de quem já é membro (mesmo formato do pedido de entrada). */
export type PatternRequestRow = JoinRequestRow;
/** Regra de escala (`schedule_patterns`). `time` como "HH:mm:ss"; `numeric` pode chegar como número. */
export interface PatternRow {
  id: string;
  group_id: string;
  user_id: string;
  kind: 'cycle' | 'parity' | 'weekdays';
  parity: 'even' | 'odd' | null;
  weekdays: number[] | null;
  start_time: string;
  anchor_start: string;
  duty_hours: number | string;
  cycle_hours: number;
  label: string;
  active: boolean;
  /** Quando foi desativada (regra inativa); só gera plantões que começam antes. */
  ended_at: string | null;
}
export interface PersonRow {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
}
/** Compromisso pessoal (`personal_events`); o RLS só devolve os do próprio usuário. */
export interface PersonalEventRow {
  id: string;
  user_id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  note: string | null;
  source: 'manual' | 'google';
}
export interface RemoteSnapshot {
  groups: GroupRow[];
  members: MemberRow[];
  joinRequests: JoinRequestRow[];
  /** Regras ativas e as desativadas dentro da janela de geração (`ended_at` desde o começo do mês anterior). */
  patterns: PatternRow[];
  /** Pedidos de mudança de escala (o próprio e, para o gerente, os do grupo). */
  patternRequests: PatternRequestRow[];
  people: PersonRow[];
  /** Compromissos do próprio usuário que terminam desde o começo do mês anterior (A-12). Ausente = não buscados: os locais ficam como estão. */
  personalEvents?: PersonalEventRow[];
}
export interface InviteMatch {
  id: string;
  name: string;
  color: string;
  memberCount: number;
  managerName: string | null;
  /** 'HH:mm' */
  dayStart: string;
  /** 'HH:mm' */
  nightStart: string;
  timezone: string;
}
