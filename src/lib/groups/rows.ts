import type { NotificationPrefs, NotificationType, PatternDraft } from '../types';

/** Linhas como chegam do Supabase (colunas snake_case; `time` como "HH:mm:ss"). */
export interface GroupRow {
  id: string;
  name: string;
  color: string;
  /** `personal` = escala pessoal (P-09): sem código de convite. */
  kind: 'team' | 'personal';
  invite_code: string | null;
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
/** Evento da cadeia de um plantão (`shift_transfers`); o RLS só entrega a cadeia a quem está nela e ao gerente (T-06). */
export interface TransferRow {
  seq: number;
  type: 'swap' | 'cover' | 'undo' | 'return' | 'extra' | 'leave';
  from_user_id: string;
  to_user_id: string;
  at: string;
  request_id: string | null;
}
/** Plantão que mudou de mãos (`shift_overrides`); sem o dono original (só a cadeia o revela) e com a cadeia embutida. */
export interface ShiftOverrideRow {
  id: string;
  group_id: string;
  pattern_id: string;
  assigned_user_id: string;
  starts_at: string;
  ends_at: string;
  period: 'day' | 'night';
  kind: 'regular';
  /** `absent` = falta OU atestado (colegas só veem "ausente", V-06); o tipo vem de `shift_absences`. */
  status: 'scheduled' | 'swapped' | 'absent' | 'day_off' | 'given_away';
  shift_transfers?: TransferRow[] | null;
}
/** Contato pessoal (`personal_contacts`); o RLS só entrega os do próprio usuário (V-08). */
export interface PersonalContactRow {
  id: string;
  name: string;
  color: string;
  icon: string;
}
/** Férias pessoais (`personal_vacations`); o RLS só entrega as do próprio usuário (V-08). */
export interface PersonalVacationRow {
  id: string;
  group_id: string | null;
  from_date: string;
  to_date: string;
}
/** Troca pessoal (`personal_swaps`); o RLS só entrega as do próprio usuário (V-08). */
export interface PersonalSwapRow {
  id: string;
  group_id: string;
  shift_id: string;
  contact_id: string | null;
  received_extra_id: string | null;
  note: string | null;
  created_at: string;
}
/** Pedido de troca, de desfazer ou de devolução (`swap_requests`). */
export interface SwapRequestRow {
  id: string;
  group_id: string;
  kind: 'swap' | 'undo' | 'return';
  requester_id: string;
  target_id: string;
  requester_shift_id: string;
  offered_shift_ids: string[];
  accepted_shift_id: string | null;
  message: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
  undo_of: string | null;
  created_at: string;
  responded_at: string | null;
  expires_at: string;
}
/** Falta ou atestado de um plantão (`shift_absences`); o RLS só entrega à própria pessoa e aos gerentes do grupo (V-06). */
export interface ShiftAbsenceRow {
  shift_id: string;
  group_id: string;
  user_id: string;
  type: 'absence' | 'medical_leave';
  note: string | null;
  created_by: string | null;
  created_at: string;
}
/** Pedido de folga (`leave_requests`); o RLS só entrega à própria pessoa e aos gerentes do grupo. */
export interface LeaveRequestRow {
  id: string;
  group_id: string;
  user_id: string;
  shift_ids: string[];
  reason: 'bank_hours' | 'compensation' | 'personal' | 'other';
  note: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  manager_note: string | null;
  created_at: string;
  decided_at: string | null;
  decided_by: string | null;
}
/** Convite de um extra (`extra_assignments`); o RLS entrega só os aceites aos colegas e tudo ao gerente e ao convidado. */
export interface ExtraAssignmentRow {
  user_id: string;
  status: 'pending' | 'accepted' | 'declined';
  responded_at: string | null;
}
/** Plantão extra aberto pelo gerente (`extra_shifts`), com os convites visíveis embutidos (A-16). */
export interface ExtraShiftRow {
  id: string;
  group_id: string;
  date: string;
  period: 'day' | 'night';
  starts_at: string;
  ends_at: string;
  slots: number;
  note: string | null;
  status: 'open' | 'filled' | 'cancelled';
  created_by: string | null;
  created_at: string;
  extra_assignments?: ExtraAssignmentRow[] | null;
}
/** Oferta de extra do membro (`extra_offers`); o RLS só entrega à pessoa e aos gerentes do grupo. */
export interface ExtraOfferRow {
  id: string;
  group_id: string;
  user_id: string;
  slots: { date: string; period: 'day' | 'night' }[];
  note: string | null;
  status: 'pending' | 'approved' | 'partially_approved' | 'rejected' | 'cancelled';
  approved_slots: { date: string; period: 'day' | 'night' }[] | null;
  manager_note: string | null;
  created_at: string;
  decided_at: string | null;
  decided_by: string | null;
}
/** Notificação já vencida do próprio usuário (`notifications`; o RLS só entrega as dele e as com `send_at <= now()`). */
export interface NotificationRow {
  id: string;
  group_id: string | null;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  send_at: string;
  read_at: string | null;
  urgent: boolean;
}
/** Preferências de aviso (`notification_prefs`); `time` como "HH:mm:ss". Sem linha = o servidor usa o padrão. */
export interface NotificationPrefsRow {
  quiet_start: string;
  quiet_end: string;
  day_shift_reminder: NotificationPrefs['dayShiftReminder'];
  night_shift_reminder: NotificationPrefs['nightShiftReminder'];
  allow_urgent: boolean;
  post_night_silence: boolean;
}
export interface RemoteSnapshot {
  /** Início da busca (ISO, A-12): nada antes dele veio do banco. Ausente = começo do mês anterior. */
  since?: string;
  /** Até quando gerar os plantões (ISO): o fim do período aberto na tela. Ausente = janela padrão. */
  until?: string;
  groups: GroupRow[];
  members: MemberRow[];
  joinRequests: JoinRequestRow[];
  /** Regras ativas e as desativadas dentro da janela de geração (`ended_at` desde `since`). */
  patterns: PatternRow[];
  /** Pedidos de mudança de escala (o próprio e, para o gerente, os do grupo). */
  patternRequests: PatternRequestRow[];
  people: PersonRow[];
  /** Compromissos do próprio usuário que terminam desde `since` (A-12). Ausente = não buscados: os locais ficam como estão. */
  personalEvents?: PersonalEventRow[];
  /** Plantões que mudaram de mãos e terminam desde `since`, com a cadeia permitida (A-14). */
  overrides?: ShiftOverrideRow[];
  /** Pedidos de troca, desfazer e devolver (os pendentes e os recentes) em que a pessoa é parte ou gerente do grupo. */
  swapRequests?: SwapRequestRow[];
  /** Faltas/atestados dos plantões que terminam desde `since` (a pessoa e, para gerente, o grupo). */
  absences?: ShiftAbsenceRow[];
  /** Pedidos de folga (pendentes e recentes) da pessoa e, para gerente, do grupo. */
  leaves?: LeaveRequestRow[];
  /** Extras não cancelados que terminam desde `since`, com os convites que a pessoa pode ver. */
  extras?: ExtraShiftRow[];
  /** Ofertas de extra (pendentes e recentes) da pessoa e, para gerente, do grupo. */
  extraOffers?: ExtraOfferRow[];
  /** Contatos pessoais do usuário (P-09). Ausente = não buscados: os locais ficam como estão. */
  personalContacts?: PersonalContactRow[];
  personalVacations?: PersonalVacationRow[];
  /** Trocas pessoais do usuário (P-09). */
  personalSwaps?: PersonalSwapRow[];
  /** Notificações vencidas do usuário desde o começo do mês anterior (A-17). Ausente = não buscadas: as locais ficam. */
  notifications?: NotificationRow[];
  /** Preferências de aviso no banco; `null` = ainda sem linha (as locais sobem uma vez); ausente = não buscadas. */
  notificationPrefs?: NotificationPrefsRow | null;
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
