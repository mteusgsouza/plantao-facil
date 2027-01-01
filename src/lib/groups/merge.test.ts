import { describe, expect, it } from 'vitest';
import { createSeedState } from '../mock/seed';
import type { SchedulePattern } from '../types';
import type { InviteMatch, JoinRequestRow, PatternRow, RemoteSnapshot } from './rows';
import { groupFromInvite, mergeRemote } from './merge';

const ME = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';
const G = 'g-remote-1';
const pattern = { kind: 'weekdays' as const, weekdays: [1, 3], startTime: '07:00', dutyHours: 12, label: 'Seg, qua' };

const request = (over: Partial<JoinRequestRow>): JoinRequestRow => ({
  id: 'r1',
  group_id: G,
  user_id: ME,
  pattern,
  status: 'pending',
  note: null,
  created_at: '2026-12-01T10:00:00Z',
  decided_at: null,
  decided_by: null,
  ...over,
});

const NOW = new Date(2026, 11, 1, 9, 0);
const rule = (over: Partial<PatternRow> = {}): PatternRow => ({
  id: 'pat-1',
  group_id: G,
  user_id: OTHER,
  kind: 'cycle',
  parity: null,
  weekdays: null,
  start_time: '07:00:00',
  anchor_start: '2026-12-01T10:00:00Z',
  duty_hours: 12,
  cycle_hours: 48,
  label: '12x36',
  active: true,
  ended_at: null,
  ...over,
});

const snap = (over: Partial<RemoteSnapshot> = {}): RemoteSnapshot => ({
  groups: [
    {
      id: G,
      name: 'Grupo Real',
      color: 'rose',
      kind: 'team',
      invite_code: 'GR-1234',
      timezone: 'America/Sao_Paulo',
      day_start: '07:00:00',
      night_start: '19:00:00',
      min_staff_day: 2,
      min_staff_night: 1,
      min_rest_hours: 11,
      min_change_notice_hours: 48,
    },
  ],
  members: [
    { group_id: G, user_id: ME, role: 'manager', on_duty: false },
    { group_id: G, user_id: OTHER, role: 'member', on_duty: true },
  ],
  joinRequests: [],
  patterns: [],
  patternRequests: [],
  people: [
    { id: ME, full_name: 'Eu', avatar_url: 'http://x/me.png' },
    { id: OTHER, full_name: null, avatar_url: null },
  ],
  ...over,
});

describe('mergeRemote', () => {
  it('traz grupos remotos com HH:mm, membros e usuários', () => {
    const s = mergeRemote(createSeedState(), snap(), ME, NOW);
    const g = s.groups.find((x) => x.id === G);
    expect(g).toMatchObject({
      remote: true,
      dayStart: '07:00',
      nightStart: '19:00',
      inviteCode: 'GR-1234',
      color: 'rose',
    });
    expect(s.members).toContainEqual({ groupId: G, userId: 'u1', role: 'manager', status: 'active', onDuty: false });
    expect(s.members).toContainEqual({ groupId: G, userId: OTHER, role: 'member', status: 'active', onDuty: true });
    expect(s.users.find((u) => u.id === OTHER)?.name).toBe('Sem nome');
    expect(s.users.find((u) => u.id === 'u1')?.avatarUrl).toBe('http://x/me.png');
    expect(s.users.find((u) => u.id === 'u1')?.name).toBe('Eu');
    expect(s.users.some((u) => u.id === ME)).toBe(false);
  });

  it('foto removida do usuário logado some também da cópia local', () => {
    const base = mergeRemote(createSeedState(), snap(), ME, NOW);
    const s = mergeRemote(base, snap({ people: [{ id: ME, full_name: 'Eu', avatar_url: null }] }), ME, NOW);
    expect(s.users.find((u) => u.id === 'u1')?.avatarUrl).toBeUndefined();
  });

  it('atualiza nome de outro usuário já existente e cai para teal em cor inválida', () => {
    const base = mergeRemote(createSeedState(), snap(), ME);
    const s = mergeRemote(
      base,
      snap({
        people: [{ id: OTHER, full_name: ' Ana ', avatar_url: null }],
        groups: [{ ...snap().groups[0], color: 'x' }],
      }),
      ME,
    );
    expect(s.users.find((u) => u.id === OTHER)?.name).toBe('Ana');
    expect(s.groups.find((x) => x.id === G)?.color).toBe('teal');
  });

  it('pedido pendente gera membro pending e patternRequest join', () => {
    const s = mergeRemote(createSeedState(), snap({ joinRequests: [request({ user_id: OTHER })] }), ME);
    expect(s.members).toContainEqual({ groupId: G, userId: OTHER, role: 'member', status: 'pending' });
    expect(s.patternRequests.find((r) => r.id === 'r1')).toMatchObject({
      kind: 'join',
      userId: OTHER,
      status: 'pending',
    });
  });

  it('pedido de entrada aprovado não gera escala local: a regra vem do banco', () => {
    const approved = request({ status: 'approved', decided_at: '2026-12-01T11:00:00Z', decided_by: ME, note: 'ok' });
    const s = mergeRemote(createSeedState(), snap({ joinRequests: [approved] }), ME, NOW);
    expect(s.patterns.some((x) => x.groupId === G)).toBe(false);
    expect(s.shifts.some((x) => x.groupId === G)).toBe(false);
    expect(s.patternRequests.find((r) => r.id === 'r1')).toMatchObject({ decidedBy: 'u1', note: 'ok' });
  });

  it('pedido de mudança vira patternRequest change, sem membro pendente', () => {
    const change = request({ id: 'c1', user_id: OTHER });
    const s = mergeRemote(createSeedState(), snap({ patternRequests: [change] }), ME, NOW);
    expect(s.patternRequests.find((r) => r.id === 'c1')).toMatchObject({ kind: 'change', userId: OTHER });
    expect(s.members.filter((m) => m.groupId === G && m.status === 'pending')).toHaveLength(0);
  });

  it('remove grupo remoto que sumiu e mantém os do mock', () => {
    const seed = createSeedState();
    const withReq = mergeRemote(seed, snap({ joinRequests: [request({})] }), ME);
    const s = mergeRemote(
      withReq,
      snap({ groups: [], members: [], joinRequests: [], patterns: [], patternRequests: [], people: [] }),
      ME,
    );
    expect(s.groups.some((x) => x.remote)).toBe(false);
    expect(s.members.some((m) => m.groupId === G)).toBe(false);
    expect(s.patternRequests.some((r) => r.id === 'r1')).toBe(false);
    expect(s.groups).toHaveLength(seed.groups.length);
    expect(s.members).toHaveLength(seed.members.length);
  });

  it('é idempotente', () => {
    const sn = snap({ joinRequests: [request({}), request({ id: 'r2', user_id: OTHER, status: 'rejected' })] });
    const a = mergeRemote(createSeedState(), sn, ME);
    expect(mergeRemote(a, sn, ME)).toEqual(a);
  });
});

describe('mergeRemote: escalas', () => {
  const withRule = (over: Partial<PatternRow> = {}) => snap({ patterns: [rule(over)] });
  const shiftsOf = (s: ReturnType<typeof mergeRemote>, user: string) =>
    s.shifts.filter((x) => x.groupId === G && x.assignedUserId === user);

  it('gera os plantões de todos do grupo a partir das regras do banco (ids determinísticos)', () => {
    const sn = snap({ patterns: [rule(), rule({ id: 'pat-2', user_id: ME, anchor_start: '2026-12-01T22:00:00Z' })] });
    const s = mergeRemote(createSeedState(), sn, ME, NOW);
    expect(s.patterns.filter((p) => p.groupId === G).map((p) => [p.id, p.userId])).toEqual([
      ['pat-1', OTHER],
      ['pat-2', 'u1'],
    ]);
    const other = shiftsOf(s, OTHER);
    expect(other.length).toBeGreaterThan(40);
    expect(other[0]).toMatchObject({ scheduleId: 'pat-1', kind: 'regular', status: 'scheduled', period: 'day' });
    expect(other[0].id).toMatch(/^sh_pat-1_\d{10}$/);
    expect(shiftsOf(s, 'u1')[0]).toMatchObject({ period: 'night' });
    // nada antes da âncora, e a janela vai até hoje + 4 meses
    expect(new Date(other[0].startsAt).getTime()).toBeGreaterThanOrEqual(new Date('2026-12-01T10:00:00Z').getTime());
    expect(new Date(other[other.length - 1].startsAt).getTime()).toBeGreaterThan(
      new Date(2027, 3, 1).getTime() - 5 * 864e5,
    );
  });

  it('é idempotente e troca a regra ao mudar no banco (sem sobras do plantão antigo)', () => {
    const a = mergeRemote(createSeedState(), withRule(), ME, NOW);
    expect(mergeRemote(a, withRule(), ME, NOW)).toEqual(a);
    const b = mergeRemote(a, withRule({ id: 'pat-9', anchor_start: '2026-12-01T22:00:00Z' }), ME, NOW);
    expect(b.shifts.some((x) => x.scheduleId === 'pat-1')).toBe(false);
    expect(shiftsOf(b, OTHER)[0]).toMatchObject({ scheduleId: 'pat-9', period: 'night' });
  });

  it('descarta trocas, faltas, folgas e extras locais de grupo real e regulares sem mudança (A-14, T-08, A-16)', () => {
    const a = mergeRemote(createSeedState(), withRule(), ME, NOW);
    const [first, second, third] = shiftsOf(a, OTHER);
    const extra = { ...third, id: 'x-extra', kind: 'extra' as const, scheduleId: undefined };
    const edited = {
      ...a,
      shifts: a.shifts.map((x) =>
        x.id === first.id
          ? { ...x, status: 'absent' as const }
          : x.id === second.id
            ? { ...x, assignedUserId: ME, history: [{ type: 'swap' as const }] as never }
            : x,
      ),
    };
    const s = mergeRemote({ ...edited, shifts: [...edited.shifts, extra] }, withRule({ id: 'pat-9' }), ME, NOW);
    // a falta local nunca foi vista pelo gerente: o banco manda (e a regra nova não gera esse plantão)
    expect(s.shifts.find((x) => x.id === first.id)).toBeUndefined();
    const same = mergeRemote(edited, withRule(), ME, NOW);
    expect(same.shifts.find((x) => x.id === first.id)?.status).toBe('scheduled');
    // a troca local nunca foi vista pelo colega: o banco manda (o plantão volta a quem a regra gera)
    expect(s.shifts.find((x) => x.id === second.id)).toBeUndefined();
    expect(s.shifts.some((x) => x.id === 'x-extra')).toBe(false);
    expect(s.shifts.some((x) => x.id === third.id)).toBe(false);
  });

  it('não mexe em plantões e regras de grupos de exemplo e some com os do grupo que saiu', () => {
    const seed = createSeedState();
    const a = mergeRemote(seed, withRule(), ME, NOW);
    expect(a.shifts.filter((x) => x.groupId !== G)).toEqual(seed.shifts);
    const b = mergeRemote(a, snap({ groups: [], members: [], people: [] }), ME, NOW);
    expect(b.shifts.filter((x) => x.groupId === G)).toEqual([]);
    expect(b.patterns).toEqual(seed.patterns);
  });

  it('regra local ainda não enviada ao banco continua valendo até o envio', () => {
    const local: SchedulePattern = {
      id: 'p_local',
      userId: 'u1',
      groupId: G,
      kind: 'cycle',
      startTime: '07:00',
      anchorStart: '2026-12-01T10:00:00.000Z',
      dutyHours: 12,
      cycleHours: 48,
      label: '12x36',
      active: true,
    };
    const members = [{ group_id: G, user_id: ME, role: 'member' as const, on_duty: true }];
    const snap0 = snap({ members });
    const base = mergeRemote(createSeedState(), snap0, ME, NOW);
    const seeded = { ...base, patterns: [...base.patterns, local] };
    const s = mergeRemote(seeded, snap0, ME, NOW);
    expect(s.patterns.some((p) => p.id === 'p_local')).toBe(true);
    // depois que o banco tem a regra do usuário, a local sai
    const after = mergeRemote(s, snap({ members, patterns: [rule({ id: 'db-1', user_id: ME })] }), ME, NOW);
    expect(after.patterns.filter((p) => p.groupId === G).map((p) => p.id)).toEqual(['db-1']);
  });
});

describe('mergeRemote: regra desativada (P-02)', () => {
  // ciclo 12x36 a partir de 2026-12-01 07h (SP); "hoje" do teste é 2026-12-01 09h
  const ENDED = '2026-12-10T15:00:00Z'; // 12h em SP
  const old = rule({ active: false, ended_at: ENDED });
  const next = rule({ id: 'pat-2', anchor_start: '2026-12-10T22:00:00Z' });
  const mine = (s: ReturnType<typeof mergeRemote>, id: string) => s.shifts.filter((x) => x.scheduleId === id);

  it('regra trocada mantém os plantões que começam antes de ended_at e perde os futuros', () => {
    const s = mergeRemote(createSeedState(), snap({ patterns: [old, next] }), ME, NOW);
    const before = mine(s, 'pat-1');
    expect(before.length).toBeGreaterThan(3);
    expect(before.every((x) => new Date(x.startsAt).getTime() < new Date(ENDED).getTime())).toBe(true);
    expect(mine(s, 'pat-2')[0].startsAt).toBe('2026-12-10T22:00:00.000Z');
    expect(s.patterns.find((p) => p.id === 'pat-1')?.active).toBe(false);
    expect(mergeRemote(s, snap({ patterns: [old, next] }), ME, NOW)).toEqual(s);
  });

  it('on_duty false (só a regra inativa): passados ficam, futuros somem', () => {
    const s = mergeRemote(createSeedState(), snap({ patterns: [old] }), ME, NOW);
    const all = mine(s, 'pat-1');
    expect(all.length).toBeGreaterThan(3);
    expect(all.some((x) => new Date(x.startsAt).getTime() >= new Date(ENDED).getTime())).toBe(false);
    expect(s.shifts.some((x) => x.groupId === G && x.scheduleId !== 'pat-1')).toBe(false);
  });

  it('plantão da regra nova que se sobrepõe a um passado da antiga não é gerado', () => {
    const early = rule({ id: 'pat-3', anchor_start: '2026-12-09T10:00:00Z' });
    const s = mergeRemote(createSeedState(), snap({ patterns: [old, early] }), ME, NOW);
    const overlap = mine(s, 'pat-3').filter((x) =>
      mine(s, 'pat-1').some((y) => y.startsAt < x.endsAt && y.endsAt > x.startsAt),
    );
    expect(overlap).toEqual([]);
  });
});

describe('groupFromInvite', () => {
  const match: InviteMatch = {
    id: 'x',
    name: 'N',
    color: 'sky',
    memberCount: 3,
    managerName: null,
    dayStart: '08:00',
    nightStart: '20:00',
    timezone: 'America/Sao_Paulo',
  };
  it('monta o grupo provisório', () => {
    expect(groupFromInvite(match)).toEqual({
      id: 'x',
      name: 'N',
      color: 'sky',
      timezone: 'America/Sao_Paulo',
      dayStart: '08:00',
      nightStart: '20:00',
      minStaffDay: 0,
      minStaffNight: 0,
      minRestHours: 0,
      minChangeNoticeHours: 48,
      remote: true,
    });
  });
  it('cor inválida vira teal', () => {
    expect(groupFromInvite({ ...match, color: 'zzz' }).color).toBe('teal');
  });
});

describe('mergeRemote: notificações e preferências (A-17)', () => {
  const notification = {
    id: '11111111-2222-3333-4444-555555555555',
    group_id: G,
    type: 'extra_invite' as const,
    title: 'Convite de plantão extra',
    body: 'Grupo Real · diurno',
    link: '/pedidos?tab=extras',
    send_at: '2026-12-01T10:00:00Z',
    read_at: null,
    urgent: false,
  };
  const prefsRow = {
    quiet_start: '23:00:00',
    quiet_end: '06:30:00',
    day_shift_reminder: 'eve_21h' as const,
    night_shift_reminder: 'same_day_17h' as const,
    allow_urgent: false,
    post_night_silence: true,
  };

  it('traz as notificações do banco para o usuário logado, mantém as locais e é idempotente', () => {
    const base = createSeedState();
    const once = mergeRemote(base, snap({ notifications: [notification] }), ME, NOW);
    const twice = mergeRemote(once, snap({ notifications: [notification] }), ME, NOW);
    const remote = twice.notifications.filter((n) => n.id === notification.id);
    expect(remote).toHaveLength(1);
    expect(remote[0]).toMatchObject({ userId: 'u1', type: 'extra_invite', read: false });
    expect(twice.notifications.length).toBe(base.notifications.length + 1);
  });

  it('sem notificações buscadas as locais não mudam; busca vazia tira as remotas', () => {
    const base = mergeRemote(createSeedState(), snap({ notifications: [notification] }), ME, NOW);
    expect(mergeRemote(base, snap(), ME, NOW).notifications).toEqual(base.notifications);
    expect(
      mergeRemote(base, snap({ notifications: [] }), ME, NOW).notifications.some((n) => n.id === notification.id),
    ).toBe(false);
  });

  it('as preferências do banco valem; sem linha as locais continuam', () => {
    const base = createSeedState();
    const merged = mergeRemote(base, snap({ notificationPrefs: prefsRow }), ME, NOW);
    expect(merged.prefs).toMatchObject({
      quietStart: '23:00',
      quietEnd: '06:30',
      dayShiftReminder: 'eve_21h',
      nightShiftReminder: 'same_day_17h',
      allowUrgent: false,
    });
    expect(mergeRemote(base, snap({ notificationPrefs: null }), ME, NOW).prefs).toEqual(base.prefs);
  });
});

describe('mergeRemote: período aberto na tela (A-12)', () => {
  const now = new Date(2027, 6, 15, 9);
  const starts = (over: Partial<RemoteSnapshot>) =>
    mergeRemote(createSeedState(), snap({ patterns: [rule()], ...over }), ME, now)
      .shifts.filter((x) => x.scheduleId === 'pat-1')
      .map((x) => x.startsAt)
      .sort();

  it('sem período, só a janela padrão (mês anterior a +4 meses)', () => {
    const s = starts({});
    expect(s[0].slice(0, 7)).toBe('2027-06');
    expect(s.at(-1)!.slice(0, 7)).toBe('2027-11');
  });

  it('`until` gera os meses à frente; `since` gera os buscados, nunca antes da âncora', () => {
    const s = starts({ since: '2026-01-01T03:00:00.000Z', until: '2029-02-01T03:00:00.000Z' });
    expect(s[0]).toBe('2026-12-01T10:00:00.000Z');
    expect(s.at(-1)!.slice(0, 7)).toBe('2029-01');
    expect(new Set(s).size).toBe(s.length);
  });

  it('fechar o período volta à janela padrão, sem sobra', () => {
    const wide = mergeRemote(createSeedState(), snap({ patterns: [rule()], until: '2029-02-01T03:00:00Z' }), ME, now);
    const back = mergeRemote(wide, snap({ patterns: [rule()] }), ME, now);
    expect(back.shifts).toEqual(mergeRemote(createSeedState(), snap({ patterns: [rule()] }), ME, now).shifts);
  });
});
