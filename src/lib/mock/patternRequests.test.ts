import { describe, expect, it } from 'vitest';
import { cancelPatternRequest, decidePattern, requestPattern, type RequestPatternInput } from './actions';
import { pendingCountForGroup, pendingPatternRequestsForGroup, patternRequestForUser } from './requestSelectors';
import { pendingRequestsForUser } from './requestSelectors';
import { groupsForUser, membersOfGroup, roleIn } from './selectors';
import { createSeedState } from './seed';

const seed = () => createSeedState();
const draft = { kind: 'cycle' as const, startTime: '19:00', dutyHours: 12, cycleHours: 48, label: '12x36' };
const input = (o: Partial<RequestPatternInput> = {}): RequestPatternInput => ({
  userId: 'u1',
  groupId: 'g1',
  kind: 'change',
  pattern: draft,
  ...o,
});
const patternsOf = (s: ReturnType<typeof seed>, userId: string, groupId: string) =>
  s.patterns.filter((p) => p.userId === userId && p.groupId === groupId && p.active);

describe('seed: pedidos de escala', () => {
  it('Lucas pediu para entrar (pendente) e Beatriz pediu mudança', () => {
    const s = seed();
    expect(s.patternRequests.map((r) => [r.userId, r.kind, r.status])).toEqual([
      ['u13', 'join', 'pending'],
      ['u4', 'change', 'pending'],
    ]);
    expect(s.members.find((m) => m.userId === 'u13')?.status).toBe('pending');
  });
  it('pendente não aparece como membro nem tem plantões', () => {
    const s = seed();
    expect(membersOfGroup(s, 'g1').some((m) => m.userId === 'u13')).toBe(false);
    expect(groupsForUser(s, 'u13')).toEqual([]);
    expect(roleIn(s, 'g1', 'u13')).toBeUndefined();
    expect(s.shifts.some((x) => x.assignedUserId === 'u13')).toBe(false);
  });
  it('contadores do gerente e do membro incluem pedidos de escala', () => {
    const s = seed();
    expect(pendingPatternRequestsForGroup(s, 'g1')).toHaveLength(2);
    expect(patternRequestForUser(s, 'u4', 'g1')?.id).toBe('pr2');
    expect(patternRequestForUser(s, 'u1', 'g1')).toBeUndefined();
    expect(pendingCountForGroup(s, 'g1')).toBe(6);
    expect(pendingRequestsForUser(s, 'u4')).toBe(1);
  });
});

describe('requestPattern', () => {
  it('membro: cria pedido pendente, mantém a escala atual e avisa o gerente', () => {
    const s = seed();
    const before = patternsOf(s, 'u1', 'g1');
    const r = requestPattern(s, 'prx', input());
    expect(r.applied).toBe(false);
    expect(patternsOf(r.state, 'u1', 'g1')).toEqual(before);
    expect(r.state.patternRequests.find((x) => x.id === 'prx')?.status).toBe('pending');
    const n = r.state.notifications[0]!;
    expect(n).toMatchObject({ userId: 'u2', type: 'pattern_request', link: '/gerente/pedidos?tab=escalas' });
  });
  it('novo pedido cancela o pendente anterior do mesmo grupo', () => {
    let s = requestPattern(seed(), 'a', input()).state;
    s = requestPattern(s, 'b', input({ pattern: { ...draft, label: '24x72' } })).state;
    expect(s.patternRequests.find((x) => x.id === 'a')?.status).toBe('cancelled');
    expect(patternRequestForUser(s, 'u1', 'g1')?.id).toBe('b');
  });
  it('gerente mudando a própria escala aplica direto', () => {
    const r = requestPattern(seed(), 'pm', input({ userId: 'u2' }));
    expect(r.applied).toBe(true);
    expect(r.state.patternRequests).toHaveLength(2);
    expect(patternsOf(r.state, 'u2', 'g1').map((p) => p.id)).toEqual(['pm']);
  });
  it('join cria membro pendente; se já é ativo não rebaixa', () => {
    const j = requestPattern(seed(), 'j', input({ userId: 'u9', kind: 'join' })).state;
    expect(j.members.find((m) => m.userId === 'u9' && m.groupId === 'g1')?.status).toBe('pending');
    const k = requestPattern(seed(), 'k', input({ kind: 'join' })).state;
    expect(k.members.filter((m) => m.userId === 'u1' && m.groupId === 'g1')).toHaveLength(1);
    expect(roleIn(k, 'g1', 'u1')).toBe('member');
  });
  it('grupo inexistente não faz nada', () => {
    const s = seed();
    expect(requestPattern(s, 'x', input({ groupId: 'zz' }))).toEqual({ state: s, applied: false, id: '' });
  });
});

describe('decidePattern', () => {
  it('aprovar join ativa o membro, gera plantões e avisa quem pediu', () => {
    const s = decidePattern(seed(), 'pr1', { decision: 'approved' });
    expect(s.patternRequests.find((r) => r.id === 'pr1')).toMatchObject({ status: 'approved', decidedBy: 'u2' });
    expect(roleIn(s, 'g1', 'u13')).toBe('member');
    expect(s.shifts.some((x) => x.assignedUserId === 'u13' && x.groupId === 'g1')).toBe(true);
    expect(s.notifications[0]).toMatchObject({ userId: 'u13', type: 'pattern_decision', link: '/escala' });
  });
  it('aprovar change troca a escala', () => {
    const s = decidePattern(seed(), 'pr2', { decision: 'approved', deciderId: 'u2' });
    const active = patternsOf(s, 'u4', 'g1');
    expect(active.map((p) => p.label)).toEqual(['24x72']);
  });
  it('recusar join remove o membro pendente e guarda o motivo', () => {
    const s = decidePattern(seed(), 'pr1', { decision: 'rejected', note: 'Grupo cheio' });
    expect(s.members.some((m) => m.userId === 'u13')).toBe(false);
    expect(s.patternRequests.find((r) => r.id === 'pr1')).toMatchObject({ status: 'rejected', note: 'Grupo cheio' });
    expect(s.notifications[0]!.body).toContain('Grupo cheio');
  });
  it('recusar change mantém a escala atual', () => {
    const before = seed();
    const s = decidePattern(before, 'pr2', { decision: 'rejected' });
    expect(patternsOf(s, 'u4', 'g1')).toEqual(patternsOf(before, 'u4', 'g1'));
  });
  it('só pendente, e só gerente do grupo', () => {
    const s = seed();
    expect(decidePattern(s, 'nope', { decision: 'approved' })).toBe(s);
    expect(decidePattern(s, 'pr1', { decision: 'approved', deciderId: 'u3' })).toBe(s);
    const done = decidePattern(s, 'pr1', { decision: 'approved' });
    expect(decidePattern(done, 'pr1', { decision: 'rejected' })).toBe(done);
  });
});

describe('cancelPatternRequest', () => {
  it('cancela o pedido do usuário atual e remove o membro pendente do join', () => {
    const j = requestPattern(seed(), 'j', input({ kind: 'join', groupId: 'g2' })).state;
    const s = cancelPatternRequest(
      { ...j, members: [...j.members, { groupId: 'g2', userId: 'u1', role: 'member', status: 'pending' }] },
      'j',
    );
    expect(s.patternRequests.find((r) => r.id === 'j')?.status).toBe('cancelled');
  });
  it('pedido de outra pessoa ou já decidido não muda', () => {
    const s = seed();
    expect(cancelPatternRequest(s, 'pr1')).toBe(s);
    expect(cancelPatternRequest(s, 'nope')).toBe(s);
  });
  it('cancela mudança própria', () => {
    const s = cancelPatternRequest(requestPattern(seed(), 'c', input()).state, 'c');
    expect(patternRequestForUser(s, 'u1', 'g1')).toBeUndefined();
  });
});
