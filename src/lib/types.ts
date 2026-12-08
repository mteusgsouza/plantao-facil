import type { PersonalContact, PersonalSwap, PersonalVacation } from './personal/types';

export { CONTACT_ICONS } from './personal/types';
export type { ContactIcon, PersonalContact, PersonalSwap, PersonalVacation } from './personal/types';

export type Role = 'member' | 'manager';
export type Period = 'day' | 'night';
export type ShiftKind = 'regular' | 'extra';
export type ShiftStatus = 'scheduled' | 'swapped' | 'absent' | 'medical_leave' | 'cancelled' | 'day_off';
export interface User {
  id: string;
  name: string;
  avatarUrl?: string;
  email: string;
  quietStart: string;
  quietEnd: string; /* 'HH:mm' */
}
export type GroupColor = 'teal' | 'rose' | 'violet' | 'sky' | 'lime' | 'orange';
export interface Group {
  id: string;
  color: GroupColor;
  name: string;
  /** Código de convite do grupo (G-08); quem digita ou abre o link entra pedindo ao gerente. */
  inviteCode?: string;
  timezone: string;
  dayStart: string;
  nightStart: string;
  minStaffDay: number;
  minStaffNight: number;
  minRestHours: number;
  /** Antecedência mínima (horas) para pedir desfazer troca / pedir de volta (padrão 48). */
  minChangeNoticeHours: number;
  /** Grupo real (Supabase), mesclado no estado do mock; ausente = local, sem banco. */
  remote?: boolean;
  /** Escala pessoal (P-09): grupo de uma pessoa só, que só o dono vê (V-08); fica fora de toda tela de grupo. */
  personal?: boolean;
}
export interface GroupMember {
  groupId: string;
  userId: string;
  role: Role;
  /** 'pending': pediu para entrar e aguarda o gerente (não é membro ativo). Ausente = ativo. */
  status?: 'pending' | 'active';
  /** Faz plantão neste grupo (G-09). Ausente = true; só gerente pode ser `false` ("Só gestão"). */
  onDuty?: boolean;
}
export interface SchedulePattern {
  id: string;
  userId: string;
  groupId: string;
  /** 'cycle': ciclo continuo (12x36...) a partir de anchorStart; 'parity': dias pares/impares do mes; 'weekdays': dias fixos da semana. */
  kind: 'cycle' | 'parity' | 'weekdays';
  parity?: 'even' | 'odd';
  /** 0=dom ... 6=sab */
  weekdays?: number[];
  /** Horario de inicio do plantao, 'HH:mm'. */
  startTime: string;
  /** ISO. cycle: primeiro plantao do ciclo; parity/weekdays: nada e gerado antes deste instante. */
  anchorStart: string;
  dutyHours: number;
  /** So para cycle. */
  cycleHours: number;
  label: string; /* '12x36', 'Dias pares', 'Seg, qua, sex' */
  active: boolean;
}
/** Dados de uma escala ainda não aplicada (pedido de cadastro/mudança). */
export interface PatternDraft {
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
/** Tipo de evento na cadeia de um plantão: `swap`/`cover` (troca com/sem contrapartida), `undo` (troca desfeita), `return` (devolvido a alguém da cadeia), `extra` (plantão extra aceito) e `leave` (folga aprovada). */
export type TransferType = 'swap' | 'cover' | 'undo' | 'return' | 'extra' | 'leave';
/** Um evento da cadeia do plantão. `fromUserId`/`toUserId`: quem tinha e quem passou a ter (extra: gerente → pessoa; folga: pessoa → gerente). */
export interface ShiftTransfer {
  type: TransferType;
  fromUserId: string;
  toUserId: string;
  at: string;
  requestId?: string;
}
export interface Shift {
  id: string;
  groupId: string;
  scheduleId?: string;
  originalUserId: string;
  assignedUserId: string;
  startsAt: string;
  endsAt: string;
  period: Period;
  kind: ShiftKind;
  status: ShiftStatus;
  swapRequestId?: string;
  /** Cadeia completa de transferências, em ordem. Ausente = plantão nunca mudou de mãos (veja `transferChain`). */
  history?: ShiftTransfer[];
}
export type SwapStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
/** `swap`: troca comum; `undo`: pedido para desfazer uma troca direta já aceita (`undoOfSwapId`); `return`: pedir de volta um plantão que já passou adiante (quem o tem hoje é o `targetId`; `offeredShiftIds` = plantões do solicitante oferecidos em contrapartida). Ausente = `swap`. */
export type SwapKind = 'swap' | 'undo' | 'return';
export interface SwapRequest {
  id: string;
  kind?: SwapKind;
  /** Só `undo`: troca aceita que será desfeita. */
  undoOfSwapId?: string;
  requesterId: string;
  targetId: string;
  requesterShiftId: string;
  offeredShiftIds: string[];
  /* plantões do alvo que o solicitante cobre em troca; vazio = sem contrapartida */ acceptedShiftId?: string;
  status: SwapStatus;
  message?: string;
  createdAt: string;
  respondedAt?: string;
}
export type AbsenceType = 'absence' | 'medical_certificate';
export interface Absence {
  id: string;
  shiftId: string;
  userId: string;
  type: AbsenceType;
  note?: string;
  attachmentName?: string;
  createdAt: string;
}
export interface PersonalEvent {
  id: string;
  userId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  source: 'manual' | 'google';
  /** Observação opcional (até 500 caracteres); ainda sem campo na tela. */
  note?: string;
  /** Só local: criado neste aparelho e ainda não guardado na conta (A-13); a próxima sincronização envia. */
  pending?: boolean;
}
export type ExtraInviteStatus = 'pending' | 'accepted' | 'declined';
export interface ExtraRequest {
  id: string;
  groupId: string;
  createdBy: string;
  startsAt: string;
  endsAt: string;
  period: Period;
  slots: number;
  note?: string;
  invites: { userId: string; status: ExtraInviteStatus }[];
  createdAt: string;
}
export type LeaveReason = 'bank_hours' | 'compensation' | 'personal' | 'other';
export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
/** Pedido de folga do membro (um ou mais plantões do mesmo grupo); o gerente aprova ou recusa. */
export interface LeaveRequest {
  id: string;
  userId: string;
  groupId: string;
  shiftIds: string[];
  reason: LeaveReason;
  note?: string;
  status: RequestStatus;
  createdAt: string;
  decidedAt?: string;
  decidedBy?: string;
  managerNote?: string;
}
/** Pedido de escala do membro: `join` (entrar no grupo) ou `change` (cadastrar/mudar); o gerente aprova ou recusa. */
export interface PatternRequest {
  id: string;
  userId: string;
  groupId: string;
  kind: 'join' | 'change';
  pattern: PatternDraft;
  status: RequestStatus;
  createdAt: string;
  decidedAt?: string;
  decidedBy?: string;
  /** Motivo da recusa, escrito pelo gerente. */
  note?: string;
}
/** Turno (dia + período) em que o membro se oferece para um extra. `date` é YYYY-MM-DD. */
export interface ExtraSlot {
  date: string;
  period: Period;
}
export type ExtraOfferStatus = RequestStatus | 'partially_approved';
/** Oferta espontânea de extra do membro (ao contrário de `ExtraRequest`, que parte do gerente). */
export interface ExtraOffer {
  id: string;
  userId: string;
  groupId: string;
  slots: ExtraSlot[];
  note?: string;
  status: ExtraOfferStatus;
  approvedSlots?: ExtraSlot[];
  createdAt: string;
  decidedAt?: string;
  decidedBy?: string;
  managerNote?: string;
}
export type NotificationType =
  | 'shift_reminder'
  | 'swap_request'
  | 'swap_response'
  | 'extra_invite'
  | 'extra_response'
  | 'absence'
  | 'leave_request'
  | 'leave_decision'
  | 'extra_offer'
  | 'extra_offer_decision'
  | 'pattern_request'
  | 'pattern_decision';
export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  sendAt: string;
  read: boolean;
  link?: string;
}
export interface NotificationPrefs {
  quietStart: string;
  quietEnd: string;
  dayShiftReminder: 'eve_20h' | 'eve_21h' | 'same_day_05h' | 'off';
  nightShiftReminder: 'same_day_15h' | 'same_day_12h' | 'same_day_17h' | 'off';
  allowUrgent: boolean;
  postNightSilence: boolean;
}

/** Estado completo do mock (tudo que é persistido em localStorage, exceto UI). */
export interface MockState {
  users: User[];
  groups: Group[];
  members: GroupMember[];
  patterns: SchedulePattern[];
  shifts: Shift[];
  swaps: SwapRequest[];
  absences: Absence[];
  personalEvents: PersonalEvent[];
  extras: ExtraRequest[];
  leaves: LeaveRequest[];
  extraOffers: ExtraOffer[];
  patternRequests: PatternRequest[];
  /** Contatos pessoais do usuário atual (P-09). */
  contacts: PersonalContact[];
  /** Períodos de férias da escala pessoal (P-09); só os do próprio usuário. */
  vacations: PersonalVacation[];
  /** Trocas pessoais do usuário atual (P-09). */
  personalSwaps: PersonalSwap[];
  notifications: AppNotification[];
  /** Preferências do usuário atual (u1). */
  prefs: NotificationPrefs;
}

export type StaffingLevel = 'ok' | 'warn' | 'critical';
