import { generateShifts } from '../schedule/generate';
import type {
  Absence,
  AppNotification,
  ExtraOffer,
  ExtraRequest,
  Group,
  GroupMember,
  LeaveRequest,
  MockState,
  NotificationPrefs,
  PatternRequest,
  PersonalEvent,
  SchedulePattern,
  Shift,
  ShiftTransfer,
  SwapRequest,
  User,
} from '../types';

/**
 * Data de referência dos dados de exemplo (2026-12-01 09:00, horário local): o seed é montado em torno dela.
 * Não é o "hoje" do app (esse é o relógio de `lib/clock`); serve de data fixa para os testes (`src/test/setup.ts`).
 */
export const SEED_NOW = new Date(2026, 11, 1, 9, 0);
export const CURRENT_USER_ID = 'u1';
/** Janela em que o seed gera as escalas de exemplo: [SEED_FROM, SEED_TO). */
const SEED_FROM = new Date(2026, 10, 1);
const SEED_TO = new Date(2027, 2, 1);

/** Data local -> ISO. `m` é 1-12. */
const iso = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).toISOString();

const quiet = { quietStart: '22:00', quietEnd: '07:00' };
const user = (id: string, name: string): User => ({
  id,
  name,
  email: `${name.split(' ')[0]!.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}@hospital.exemplo`,
  ...quiet,
});

export const users: User[] = [
  user('u1', 'Mateus Lima'),
  user('u2', 'Carla Souza'),
  user('u3', 'Rafael Alves'),
  user('u4', 'Beatriz Nunes'),
  user('u5', 'Diego Martins'),
  user('u6', 'Fernanda Costa'),
  user('u7', 'Paulo Ribeiro'),
  user('u8', 'Juliana Prado'),
  user('u9', 'Helena Duarte'),
  user('u10', 'Lucas Barros'),
  user('u11', 'Camila Freitas'),
  user('u12', 'Thiago Moreira'),
  user('u13', 'Lucas Almeida'),
  user('u14', 'Renata Quintela'),
  user('u15', 'Marcos Vieira'),
  user('u16', 'Patrícia Gontijo'),
  user('u17', 'André Teixeira'),
  user('u18', 'Larissa Mendonça'),
  user('u19', 'Gustavo Pimentel'),
];

export const groups: Group[] = [
  {
    id: 'g1',
    color: 'teal',
    name: 'UTI Adulto',
    inviteCode: 'UTI-4821',
    timezone: 'America/Sao_Paulo',
    dayStart: '07:00',
    nightStart: '19:00',
    minStaffDay: 3,
    minStaffNight: 2,
    minRestHours: 0,
    minChangeNoticeHours: 48,
  },
  {
    id: 'g2',
    color: 'rose',
    name: 'Pronto-Socorro',
    inviteCode: 'PS-3170',
    timezone: 'America/Sao_Paulo',
    dayStart: '07:00',
    nightStart: '19:00',
    minStaffDay: 2,
    minStaffNight: 1,
    minRestHours: 0,
    minChangeNoticeHours: 48,
  },
  {
    id: 'g3',
    color: 'violet',
    name: 'Maternidade Odete Valadares (MOV)',
    inviteCode: 'MOV-2026',
    timezone: 'America/Sao_Paulo',
    dayStart: '07:00',
    nightStart: '19:00',
    minStaffDay: 3,
    minStaffNight: 2,
    minRestHours: 0,
    minChangeNoticeHours: 48,
  },
];

export const members: GroupMember[] = [
  ...['u1', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8'].map((userId): GroupMember => ({
    groupId: 'g1',
    userId,
    role: 'member',
  })),
  { groupId: 'g1', userId: 'u2', role: 'manager' },
  ...['u1', 'u10', 'u11', 'u12'].map((userId): GroupMember => ({ groupId: 'g2', userId, role: 'member' })),
  { groupId: 'g2', userId: 'u9', role: 'manager' },
  // Quem trabalha em dois hospitais: u10 e u11 também estão na UTI (plantões emendados entre grupos).
  ...['u10', 'u11'].map((userId): GroupMember => ({ groupId: 'g1', userId, role: 'member' })),
  // u13 pediu para entrar na UTI e aguarda o gerente (ainda não é membro ativo).
  { groupId: 'g1', userId: 'u13', role: 'member', status: 'pending' },
  // Maternidade Odete Valadares (MOV): grupo de teste com código de convite próprio (sem o usuário atual).
  ...['u15', 'u16', 'u17', 'u18', 'u19'].map((userId): GroupMember => ({ groupId: 'g3', userId, role: 'member' })),
  { groupId: 'g3', userId: 'u14', role: 'manager' },
];

// Âncoras (dias ímpares de nov/dez = "ímpar"; pares = "par"). 12x36 => duty 12, cycle 48.
const hm = (isoStr: string) => {
  const d = new Date(isoStr);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const pat = (
  id: string,
  userId: string,
  groupId: string,
  anchor: string,
  label = '12x36',
  duty = 12,
  cycle = 48,
): SchedulePattern => ({
  id,
  userId,
  groupId,
  kind: 'cycle',
  startTime: hm(anchor),
  anchorStart: anchor,
  dutyHours: duty,
  cycleHours: cycle,
  label,
  active: true,
});
/** Dias pares/impares do mes (segue o dia do mes), 12h, desde 01/11. */
const parityPat = (
  id: string,
  userId: string,
  groupId: string,
  parity: 'even' | 'odd',
  startTime: string,
): SchedulePattern => ({
  id,
  userId,
  groupId,
  kind: 'parity',
  parity,
  startTime,
  anchorStart: iso(2026, 11, 1),
  dutyHours: 12,
  cycleHours: 48,
  label: parity === 'even' ? 'Dias pares' : 'Dias ímpares',
  active: true,
});

export const patterns: SchedulePattern[] = [
  // UTI diurno, dias ímpares: u1, u3, u4 (3 = mínimo)
  pat('p1', 'u1', 'g1', iso(2026, 11, 1, 7)),
  parityPat('p3', 'u3', 'g1', 'odd', '07:00'),
  pat('p4', 'u4', 'g1', iso(2026, 10, 30, 7)),
  // UTI diurno, dias pares: u5, u6 (2 < 3 => atenção)
  parityPat('p5', 'u5', 'g1', 'even', '07:00'),
  pat('p6', 'u6', 'g1', iso(2026, 10, 31, 7)),
  // UTI noturno, ímpar: u7, u8 (2 = mínimo); par: u2 (1 < 2 => atenção)
  pat('p7', 'u7', 'g1', iso(2026, 11, 1, 19)),
  pat('p8', 'u8', 'g1', iso(2026, 10, 28, 19)),
  pat('p2', 'u2', 'g1', iso(2026, 11, 2, 19)),
  // Pronto-Socorro
  pat('p9', 'u9', 'g2', iso(2026, 11, 1, 7)),
  pat('p10', 'u10', 'g2', iso(2026, 11, 2, 7)),
  pat('p11', 'u11', 'g2', iso(2026, 11, 1, 19)),
  pat('p12', 'u12', 'g2', iso(2026, 11, 2, 19)),
  // u1 no PS: um plantão diurno a cada 14 dias (dias pares, não colide com a UTI)
  pat('p1b', 'u1', 'g2', iso(2026, 11, 4, 7), 'Quinzenal', 12, 336),
  // Plantões emendados ENTRE grupos de u1: diurno na UTI (dias ímpares) + noturno no PS no mesmo dia (24h seguidas).
  // 336h = 7 ciclos de 48h, então o noturno cai sempre num dia de UTI: 13/11, 27/11, 11/12, 25/12...
  pat('p1c', 'u1', 'g2', iso(2026, 11, 13, 19), 'Quinzenal noturno', 12, 336),
  // ...e 19/12, 02/01...
  pat('p1d', 'u1', 'g2', iso(2026, 12, 19, 19), 'Quinzenal noturno', 12, 336),
  // u11 (noturno no PS, dias ímpares) também faz um diurno na UTI a cada 14 dias (15/11, 29/11, 13/12, 27/12): emenda
  // entre grupos que o gerente do PS só vê como "emendado". u10 faz um diurno na UTI (17/12), sem plantão no PS
  // nesse dia: aparece como "disponível para emendar" num extra noturno do PS.
  pat('p11b', 'u11', 'g1', iso(2026, 11, 15, 7), 'Quinzenal', 12, 336),
  pat('p10b', 'u10', 'g1', iso(2026, 12, 17, 7), 'Quinzenal', 12, 336),
  // MOV diurno: u14 e u15 nos dias ímpares, u16 nos pares (+ u17 em dias fixos: seg, qua, sex)
  pat('p14', 'u14', 'g3', iso(2026, 11, 1, 7)),
  parityPat('p15', 'u15', 'g3', 'odd', '07:00'),
  parityPat('p16', 'u16', 'g3', 'even', '07:00'),
  {
    id: 'p17',
    userId: 'u17',
    groupId: 'g3',
    kind: 'weekdays',
    weekdays: [1, 3, 5],
    startTime: '07:00',
    anchorStart: iso(2026, 11, 1),
    dutyHours: 12,
    cycleHours: 48,
    label: 'Seg, qua, sex',
    active: true,
  },
  // MOV noturno: u18 nos dias ímpares, u19 nos pares
  pat('p18', 'u18', 'g3', iso(2026, 11, 1, 19)),
  pat('p19', 'u19', 'g3', iso(2026, 11, 2, 19)),
];

function buildShifts(): Shift[] {
  const gById = new Map(groups.map((g) => [g.id, g]));
  return patterns.flatMap((p) => generateShifts(p, gById.get(p.groupId)!, SEED_FROM, SEED_TO));
}

const allShifts = buildShifts();
const find = (userId: string, groupId: string, m: number, d: number, period: 'day' | 'night'): Shift => {
  const day = new Date(2026, m - 1, d);
  const s = allShifts.find(
    (x) =>
      x.originalUserId === userId &&
      x.groupId === groupId &&
      x.period === period &&
      new Date(x.startsAt).toDateString() === day.toDateString(),
  );
  if (!s) throw new Error(`seed: plantão não encontrado ${userId} ${m}/${d} ${period}`);
  return s;
};
const mut = (s: Shift, patch: Partial<Shift>) => Object.assign(s, patch);
/** Adiciona um evento à cadeia do plantão (seed). */
const link = (s: Shift, entry: ShiftTransfer) => Object.assign(s, { history: [...(s.history ?? []), entry] });

// ---- Trocas ----
const swaps: SwapRequest[] = [];

// 1) Passada, aceita: u3 cede 19/11 (diurno) a u5, que cede 20/11 a u3.
{
  const a = find('u3', 'g1', 11, 19, 'day');
  const b = find('u5', 'g1', 11, 20, 'day');
  mut(a, { assignedUserId: 'u5', status: 'swapped', swapRequestId: 'sw1' });
  mut(b, { assignedUserId: 'u3', status: 'swapped', swapRequestId: 'sw1' });
  link(a, { type: 'swap', fromUserId: 'u3', toUserId: 'u5', at: iso(2026, 11, 12, 15), requestId: 'sw1' });
  link(b, { type: 'swap', fromUserId: 'u5', toUserId: 'u3', at: iso(2026, 11, 12, 15), requestId: 'sw1' });
  swaps.push({
    id: 'sw1',
    requesterId: 'u3',
    targetId: 'u5',
    requesterShiftId: a.id,
    offeredShiftIds: [b.id],
    acceptedShiftId: b.id,
    status: 'accepted',
    message: 'Preciso do dia 19, cubro seu dia 20!',
    createdAt: iso(2026, 11, 12, 10),
    respondedAt: iso(2026, 11, 12, 15),
  });
}
// 2) Futura, aceita, envolve u1: u1 cede 09/12 a u6; u6 cede 10/12 a u1.
{
  const a = find('u1', 'g1', 12, 9, 'day');
  const b = find('u6', 'g1', 12, 10, 'day');
  mut(a, { assignedUserId: 'u6', status: 'swapped', swapRequestId: 'sw2' });
  mut(b, { assignedUserId: 'u1', status: 'swapped', swapRequestId: 'sw2' });
  link(a, { type: 'swap', fromUserId: 'u1', toUserId: 'u6', at: iso(2026, 11, 27, 9), requestId: 'sw2' });
  link(b, { type: 'swap', fromUserId: 'u6', toUserId: 'u1', at: iso(2026, 11, 27, 9), requestId: 'sw2' });
  swaps.push({
    id: 'sw2',
    requesterId: 'u1',
    targetId: 'u6',
    requesterShiftId: a.id,
    offeredShiftIds: [b.id],
    acceptedShiftId: b.id,
    status: 'accepted',
    message: 'Consulta no dia 9, posso cobrir o dia 10?',
    createdAt: iso(2026, 11, 26, 18),
    respondedAt: iso(2026, 11, 27, 9),
  });
}
// 3) Pendente RECEBIDA por u1: u5 pede que u1 cubra 08/12 e oferece 13/12 ou 15/12.
{
  const a = find('u5', 'g1', 12, 8, 'day');
  const o1 = find('u1', 'g1', 12, 13, 'day');
  const o2 = find('u1', 'g1', 12, 15, 'day');
  mut(a, { swapRequestId: 'sw3' });
  swaps.push({
    id: 'sw3',
    requesterId: 'u5',
    targetId: 'u1',
    requesterShiftId: a.id,
    offeredShiftIds: [o1.id, o2.id],
    status: 'pending',
    message: 'Consegue cobrir meu plantão de 08/12? Posso pagar com o dia 13 ou 15.',
    createdAt: iso(2026, 12, 1, 8, 10),
  });
}
// 4) Pendente ENVIADA por u1: u1 pede a u6 que cubra 17/12; oferece cobrir 22/12 ou 24/12 dela.
{
  const a = find('u1', 'g1', 12, 17, 'day');
  const o1 = find('u6', 'g1', 12, 22, 'day');
  const o2 = find('u6', 'g1', 12, 24, 'day');
  mut(a, { swapRequestId: 'sw4' });
  swaps.push({
    id: 'sw4',
    requesterId: 'u1',
    targetId: 'u6',
    requesterShiftId: a.id,
    offeredShiftIds: [o1.id, o2.id],
    status: 'pending',
    message: 'Posso cobrir 22 ou 24 em troca do dia 17?',
    createdAt: iso(2026, 11, 30, 21),
  });
}
// 5) Recusada: u1 pediu a u5 que cobrisse 25/11, sem contrapartida.
{
  const a = find('u1', 'g1', 11, 25, 'day');
  swaps.push({
    id: 'sw5',
    requesterId: 'u1',
    targetId: 'u5',
    requesterShiftId: a.id,
    offeredShiftIds: [],
    status: 'rejected',
    message: 'Alguém pode cobrir 25/11? Surgiu um compromisso.',
    createdAt: iso(2026, 11, 22, 9),
    respondedAt: iso(2026, 11, 23, 11),
  });
}

// 6) Cadeia de 2 saltos, u1 é o dono original: u1 -> Fernanda (troca sw6, 21/12 por 28/12) -> Diego (cobertura sw7).
//    Desfazer sw6 está bloqueado (o plantão de 21/12 já passou adiante); u1 pode PEDIR DE VOLTA a Diego.
{
  const a = find('u1', 'g1', 12, 21, 'day');
  const b = find('u6', 'g1', 12, 28, 'day');
  mut(a, { assignedUserId: 'u5', status: 'swapped', swapRequestId: 'sw7' });
  mut(b, { assignedUserId: 'u1', status: 'swapped', swapRequestId: 'sw6' });
  link(a, { type: 'swap', fromUserId: 'u1', toUserId: 'u6', at: iso(2026, 11, 24, 9), requestId: 'sw6' });
  link(a, { type: 'cover', fromUserId: 'u6', toUserId: 'u5', at: iso(2026, 11, 29, 14), requestId: 'sw7' });
  link(b, { type: 'swap', fromUserId: 'u6', toUserId: 'u1', at: iso(2026, 11, 24, 9), requestId: 'sw6' });
  swaps.push(
    {
      id: 'sw6',
      requesterId: 'u1',
      targetId: 'u6',
      requesterShiftId: a.id,
      offeredShiftIds: [b.id],
      acceptedShiftId: b.id,
      status: 'accepted',
      message: 'Troco o dia 21 pelo seu dia 28?',
      createdAt: iso(2026, 11, 23, 10),
      respondedAt: iso(2026, 11, 24, 9),
    },
    {
      id: 'sw7',
      requesterId: 'u6',
      targetId: 'u5',
      requesterShiftId: a.id,
      offeredShiftIds: [],
      status: 'accepted',
      message: 'Consegue cobrir o dia 21 para mim?',
      createdAt: iso(2026, 11, 28, 20),
      respondedAt: iso(2026, 11, 29, 14),
    },
  );
}
// 8) Troca direta DENTRO das 48h (sem contrapartida): u1 passou o PS de 02/12 a Helena. Desfazer fica desabilitado.
{
  const a = find('u1', 'g2', 12, 2, 'day');
  mut(a, { assignedUserId: 'u9', status: 'swapped', swapRequestId: 'sw8' });
  link(a, { type: 'cover', fromUserId: 'u1', toUserId: 'u9', at: iso(2026, 11, 30, 18), requestId: 'sw8' });
  swaps.push({
    id: 'sw8',
    requesterId: 'u1',
    targetId: 'u9',
    requesterShiftId: a.id,
    offeredShiftIds: [],
    status: 'accepted',
    message: 'Preciso resolver um assunto no dia 2, consegue cobrir?',
    createdAt: iso(2026, 11, 29, 20),
    respondedAt: iso(2026, 11, 30, 18),
  });
}

// ---- Falta e atestado ----
const absences: Absence[] = [];
{
  const f = find('u5', 'g1', 12, 4, 'day');
  mut(f, { status: 'absent' });
  absences.push({
    id: 'ab1',
    shiftId: f.id,
    userId: 'u5',
    type: 'absence',
    note: 'Problema familiar, não consigo comparecer.',
    createdAt: iso(2026, 12, 1, 7, 30),
  });
  const m = find('u6', 'g1', 12, 2, 'day');
  mut(m, { status: 'medical_leave' });
  absences.push({
    id: 'ab2',
    shiftId: m.id,
    userId: 'u6',
    type: 'medical_certificate',
    note: 'Atestado de 1 dia (procedimento agendado).',
    attachmentName: 'atestado-fernanda-2026-12-02.pdf',
    createdAt: iso(2026, 12, 1, 8, 5),
  });
}

// ---- Extra: UTI diurno 04/12 (u5 faltou). u3 já aceitou -> cria Shift extra. ----
const extras: ExtraRequest[] = [
  {
    id: 'x1',
    groupId: 'g1',
    createdBy: 'u2',
    startsAt: iso(2026, 12, 4, 7),
    endsAt: iso(2026, 12, 4, 19),
    period: 'day',
    slots: 2,
    note: 'Cobertura de falta. Plantão extra remunerado.',
    invites: [
      { userId: 'u1', status: 'pending' },
      { userId: 'u3', status: 'accepted' },
      { userId: 'u4', status: 'declined' },
    ],
    createdAt: iso(2026, 12, 1, 8, 30),
  },
  // Emenda aceita: u1 faz o noturno extra de 05/12 (19h–07h), emendado ao diurno regular dele (07h–19h) = 24h.
  {
    id: 'x2',
    groupId: 'g1',
    createdBy: 'u2',
    startsAt: iso(2026, 12, 5, 19),
    endsAt: iso(2026, 12, 6, 7),
    period: 'night',
    slots: 1,
    note: 'Cobertura do noturno. Plantão extra remunerado.',
    invites: [
      { userId: 'u1', status: 'accepted' },
      { userId: 'u3', status: 'declined' },
    ],
    createdAt: iso(2026, 11, 28, 10),
  },
  // Convite PENDENTE que geraria emenda para u1 (diurno regular dele em 07/12 + este noturno).
  {
    id: 'x3',
    groupId: 'g1',
    createdBy: 'u2',
    startsAt: iso(2026, 12, 7, 19),
    endsAt: iso(2026, 12, 8, 7),
    period: 'night',
    slots: 1,
    note: 'Noturno descoberto. Quem puder, aceite.',
    invites: [
      { userId: 'u1', status: 'pending' },
      { userId: 'u4', status: 'pending' },
    ],
    createdAt: iso(2026, 12, 1, 8, 40),
  },
];
allShifts.push({
  id: 'extra_x1_u3',
  groupId: 'g1',
  originalUserId: 'u3',
  assignedUserId: 'u3',
  startsAt: iso(2026, 12, 4, 7),
  endsAt: iso(2026, 12, 4, 19),
  period: 'day',
  kind: 'extra',
  status: 'scheduled',
  history: [{ type: 'extra', fromUserId: 'u2', toUserId: 'u3', at: iso(2026, 12, 1, 8, 45) }],
});

allShifts.push({
  id: 'extra_x2_u1',
  groupId: 'g1',
  originalUserId: 'u1',
  assignedUserId: 'u1',
  startsAt: iso(2026, 12, 5, 19),
  endsAt: iso(2026, 12, 6, 7),
  period: 'night',
  kind: 'extra',
  status: 'scheduled',
  history: [{ type: 'extra', fromUserId: 'u2', toUserId: 'u1', at: iso(2026, 11, 28, 10, 5) }],
});

// ---- Pedidos de escala (entrada no grupo e mudança) ----
const patternRequests: PatternRequest[] = [
  {
    id: 'pr1',
    userId: 'u13',
    groupId: 'g1',
    kind: 'join',
    pattern: {
      kind: 'cycle',
      startTime: '07:00',
      anchorStart: iso(2026, 12, 2, 7),
      dutyHours: 12,
      cycleHours: 48,
      label: '12x36',
    },
    status: 'pending',
    createdAt: iso(2026, 11, 30, 18, 20),
  },
  {
    id: 'pr2',
    userId: 'u4',
    groupId: 'g1',
    kind: 'change',
    pattern: {
      kind: 'cycle',
      startTime: '07:00',
      anchorStart: iso(2026, 12, 6, 7),
      dutyHours: 24,
      cycleHours: 96,
      label: '24x72',
    },
    status: 'pending',
    createdAt: iso(2026, 11, 30, 21, 5),
  },
];

// ---- Pedidos de folga e ofertas de extra ----
const leaves: LeaveRequest[] = [];
{
  // Passada e aprovada: u1 folgou o diurno da UTI em 11/11 (compensação). O plantão já é `day_off`.
  const past = find('u1', 'g1', 11, 11, 'day');
  mut(past, { status: 'day_off' });
  link(past, { type: 'leave', fromUserId: 'u1', toUserId: 'u2', at: iso(2026, 11, 7, 9) });
  leaves.push({
    id: 'lv0',
    userId: 'u1',
    groupId: 'g1',
    shiftIds: [past.id],
    reason: 'compensation',
    status: 'approved',
    createdAt: iso(2026, 11, 6, 10),
    decidedAt: iso(2026, 11, 7, 9),
    decidedBy: 'u2',
    managerNote: 'Aprovado, compensação do plantão extra de outubro.',
  });
  // Pendente do u1 na UTI: 03/12 diurno deixaria o turno em 2/3 (abaixo do mínimo); 17/12 continua completo.
  leaves.push({
    id: 'lv1',
    userId: 'u1',
    groupId: 'g1',
    shiftIds: [find('u1', 'g1', 12, 3, 'day').id, find('u1', 'g1', 12, 17, 'day').id],
    reason: 'bank_hours',
    note: 'Quero usar horas do banco para viajar.',
    status: 'pending',
    createdAt: iso(2026, 11, 30, 18),
  });
  // Pendente de outro membro que deixaria o turno abaixo do mínimo: u7 no noturno de 09/12 (2/2 -> 1/2).
  leaves.push({
    id: 'lv2',
    userId: 'u7',
    groupId: 'g1',
    shiftIds: [find('u7', 'g1', 12, 9, 'night').id],
    reason: 'personal',
    note: 'Casamento na família.',
    status: 'pending',
    createdAt: iso(2026, 12, 1, 7, 50),
  });
}
const extraOffers: ExtraOffer[] = [
  // u1 livre em dias em que a UTI está abaixo do mínimo (pares: diurno 2/3, noturno 1/2).
  {
    id: 'eo1',
    userId: 'u1',
    groupId: 'g1',
    slots: [
      { date: '2026-12-08', period: 'day' },
      { date: '2026-12-14', period: 'day' },
      { date: '2026-12-22', period: 'night' },
    ],
    note: 'Posso cobrir quando precisarem.',
    status: 'pending',
    createdAt: iso(2026, 11, 30, 20),
  },
  {
    id: 'eo2',
    userId: 'u3',
    groupId: 'g1',
    slots: [
      { date: '2026-12-06', period: 'day' },
      { date: '2026-12-08', period: 'day' },
    ],
    status: 'pending',
    createdAt: iso(2026, 12, 1, 8, 10),
  },
];

// ---- Agenda pessoal do u1 ----
const personalEvents: PersonalEvent[] = [
  {
    id: 'pe1',
    userId: 'u1',
    title: 'Consulta no dentista',
    startsAt: iso(2026, 12, 6, 10),
    endsAt: iso(2026, 12, 6, 12),
    allDay: false,
    source: 'manual',
  },
  {
    id: 'pe2',
    userId: 'u1',
    title: 'Curso de BLS',
    startsAt: iso(2026, 12, 12, 8),
    endsAt: iso(2026, 12, 12, 17),
    allDay: false,
    source: 'manual',
  },
  {
    id: 'pe3',
    userId: 'u1',
    title: 'Reunião de condomínio',
    startsAt: iso(2026, 12, 14, 19),
    endsAt: iso(2026, 12, 14, 21),
    allDay: false,
    source: 'google',
  },
  {
    id: 'pe4',
    userId: 'u1',
    title: 'Aniversário da mãe',
    startsAt: iso(2026, 12, 20, 0),
    endsAt: iso(2026, 12, 20, 23, 59),
    allDay: true,
    source: 'manual',
  },
];

// ---- Notificações ----
const notifications: AppNotification[] = [
  {
    id: 'n1',
    userId: 'u1',
    type: 'swap_request',
    title: 'Pedido de troca de Diego',
    body: 'Diego Martins pediu que você cubra o plantão de 08/12 (07h–19h).',
    sendAt: iso(2026, 12, 1, 8, 10),
    read: false,
    link: '/trocas',
  },
  {
    id: 'n2',
    userId: 'u1',
    type: 'extra_invite',
    title: 'Convite para plantão extra',
    body: 'Carla Souza convocou você para um extra diurno na UTI Adulto em 04/12 (07h–19h).',
    sendAt: iso(2026, 12, 1, 8, 30),
    read: false,
    link: '/calendario',
  },
  {
    id: 'n11',
    userId: 'u1',
    type: 'extra_invite',
    title: 'Convite para extra noturno (24h seguidas)',
    body: 'Carla Souza convocou você para um extra noturno na UTI Adulto em 07/12 (19h–07h). Se aceitar, você emenda com seu diurno: 24h seguidas.',
    sendAt: iso(2026, 12, 1, 8, 40),
    read: false,
    link: '/calendario',
  },
  {
    id: 'n12',
    userId: 'u1',
    type: 'extra_response',
    title: 'Extra noturno confirmado',
    body: 'Você aceitou o extra noturno de 05/12 (19h–07h) na UTI Adulto. Com o diurno do dia, são 24h seguidas.',
    sendAt: iso(2026, 11, 28, 10, 5),
    read: true,
    link: '/plantao/extra_x2_u1',
  },
  {
    id: 'n13',
    userId: 'u2',
    type: 'extra_response',
    title: 'Mateus aceitou o extra',
    body: 'Mateus Lima aceitou o plantão extra de 05/12 (noturno).',
    sendAt: iso(2026, 11, 28, 10, 5),
    read: true,
    link: '/gerente/extra',
  },
  {
    id: 'n3',
    userId: 'u1',
    type: 'shift_reminder',
    title: 'Plantão hoje',
    body: 'UTI Adulto, diurno 07h–19h.',
    sendAt: iso(2026, 12, 1, 5),
    read: true,
    link: '/calendario',
  },
  {
    id: 'n4',
    userId: 'u1',
    type: 'shift_reminder',
    title: 'Plantão em 03/12',
    body: 'UTI Adulto, diurno 07h–19h em 03/12.',
    sendAt: iso(2026, 12, 2, 20),
    read: false,
    link: '/calendario',
  },
  {
    id: 'n5',
    userId: 'u1',
    type: 'swap_response',
    title: 'Troca aceita por Fernanda',
    body: 'Fernanda Costa aceitou: você cobre 10/12 e ela cobre 09/12.',
    sendAt: iso(2026, 11, 27, 9),
    read: true,
    link: '/trocas',
  },
  {
    id: 'n6',
    userId: 'u1',
    type: 'swap_response',
    title: 'Troca recusada por Diego',
    body: 'Diego Martins recusou cobrir seu plantão de 25/11.',
    sendAt: iso(2026, 11, 23, 11),
    read: true,
    link: '/trocas',
  },
  {
    id: 'n7',
    userId: 'u1',
    type: 'shift_reminder',
    title: 'Plantão amanhã',
    body: 'UTI Adulto, diurno 07h–19h em 25/11.',
    sendAt: iso(2026, 11, 24, 20),
    read: true,
    link: '/calendario',
  },
  {
    id: 'n8',
    userId: 'u2',
    type: 'absence',
    title: 'Falta registrada',
    body: 'Diego Martins marcou falta no plantão diurno de 04/12.',
    sendAt: iso(2026, 12, 1, 7, 30),
    read: false,
    link: '/gerente',
  },
  {
    id: 'n9',
    userId: 'u2',
    type: 'absence',
    title: 'Atestado enviado',
    body: 'Fernanda Costa enviou atestado para o plantão diurno de 02/12.',
    sendAt: iso(2026, 12, 1, 8, 5),
    read: false,
    link: '/gerente',
  },
  {
    id: 'n10',
    userId: 'u2',
    type: 'extra_response',
    title: 'Rafael aceitou o extra',
    body: 'Rafael Alves aceitou o plantão extra de 04/12 (diurno).',
    sendAt: iso(2026, 12, 1, 8, 45),
    read: false,
    link: '/gerente/extra',
  },
  {
    id: 'n11',
    userId: 'u2',
    type: 'leave_request',
    title: 'Novo pedido de folga',
    body: 'Paulo Ribeiro pediu folga em 1 plantão.',
    sendAt: iso(2026, 12, 1, 7, 50),
    read: false,
    link: '/gerente/pedidos?tab=folgas',
  },
  {
    id: 'n12',
    userId: 'u2',
    type: 'extra_offer',
    title: 'Oferta de extra',
    body: 'Rafael Alves se ofereceu para 2 turnos extras.',
    sendAt: iso(2026, 12, 1, 8, 10),
    read: false,
    link: '/gerente/pedidos?tab=extras',
  },
];

export const defaultPrefs: NotificationPrefs = {
  quietStart: '22:00',
  quietEnd: '07:00',
  dayShiftReminder: 'eve_20h',
  nightShiftReminder: 'same_day_15h',
  allowUrgent: true,
  postNightSilence: true,
  googleCalendarSync: false,
  googleFreeBusyImport: true,
};

/** Gera um estado inicial novo (clone profundo, seguro para mutar/serializar). */
export function createSeedState(): MockState {
  return structuredClone({
    users,
    groups,
    members,
    patterns,
    shifts: allShifts,
    swaps,
    absences,
    personalEvents,
    extras,
    leaves,
    extraOffers,
    patternRequests,
    notifications,
    prefs: defaultPrefs,
  });
}
