import { describe, expect, it } from 'vitest';
import { createSeedState } from '../mock/seed';
import type { InviteMatch, JoinRequestRow, RemoteSnapshot } from './rows';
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

const snap = (over: Partial<RemoteSnapshot> = {}): RemoteSnapshot => ({
  groups: [
    {
      id: G,
      name: 'Grupo Real',
      color: 'rose',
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
  people: [
    { id: ME, full_name: 'Eu', avatar_url: 'http://x/me.png' },
    { id: OTHER, full_name: null, avatar_url: null },
  ],
  ...over,
});

describe('mergeRemote', () => {
  it('traz grupos remotos com HH:mm, membros e usuários', () => {
    const s = mergeRemote(createSeedState(), snap(), ME);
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
    expect(s.users.some((u) => u.id === ME)).toBe(false);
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

  it('pedido aprovado do próprio usuário gera padrão e plantões uma só vez', () => {
    const approved = request({ status: 'approved', decided_at: '2026-12-01T11:00:00Z', decided_by: ME, note: 'ok' });
    const s1 = mergeRemote(createSeedState(), snap({ joinRequests: [approved] }), ME);
    const p = s1.patterns.find((x) => x.id === 'jr-r1');
    expect(p).toMatchObject({ userId: 'u1', groupId: G });
    expect(s1.shifts.some((x) => x.scheduleId === 'jr-r1')).toBe(true);
    expect(s1.patternRequests.find((r) => r.id === 'r1')).toMatchObject({ decidedBy: 'u1', note: 'ok' });
    const s2 = mergeRemote(s1, snap({ joinRequests: [approved] }), ME);
    expect(s2.patterns.filter((x) => x.id === 'jr-r1')).toHaveLength(1);
    expect(s2.shifts.length).toBe(s1.shifts.length);
  });

  it('aprovado de outra pessoa não gera padrão', () => {
    const s = mergeRemote(
      createSeedState(),
      snap({ joinRequests: [request({ user_id: OTHER, status: 'approved' })] }),
      ME,
    );
    expect(s.patterns.some((x) => x.id === 'jr-r1')).toBe(false);
  });

  it('remove grupo remoto que sumiu e mantém os do mock', () => {
    const seed = createSeedState();
    const withReq = mergeRemote(seed, snap({ joinRequests: [request({})] }), ME);
    const s = mergeRemote(withReq, snap({ groups: [], members: [], joinRequests: [], people: [] }), ME);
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
