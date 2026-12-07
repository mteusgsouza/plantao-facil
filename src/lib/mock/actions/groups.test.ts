import { describe, expect, it } from 'vitest';
import { CURRENT_USER_ID, createSeedState } from '../seed';
import { withoutUserData } from '@/test/cleanStart';
import { groupsForUser, roleIn } from '../selectors';
import { createGroup } from './groups';
import { decidePattern, requestPattern } from './patternRequests';

const base = () => withoutUserData(createSeedState(), CURRENT_USER_ID);
const input = { name: '  Centro Cirúrgico ', dayStart: '07:00', nightStart: '19:00', minStaffDay: 4, minStaffNight: 2 };

describe('createGroup', () => {
  it('cria o grupo com os padrões e põe o usuário como gerente ativo', () => {
    const s = createGroup(base(), 'gx', input);
    const g = s.groups.find((x) => x.id === 'gx')!;
    expect(g).toMatchObject({
      name: 'Centro Cirúrgico',
      minStaffDay: 4,
      minStaffNight: 2,
      minChangeNoticeHours: 48,
      timezone: 'America/Sao_Paulo',
    });
    expect(groupsForUser(s, CURRENT_USER_ID).map((x) => x.id)).toEqual(['gx']);
    expect(roleIn(s, 'gx', CURRENT_USER_ID)).toBe('manager');
  });
  it('escolhe uma cor que nenhum grupo usa e não mexe nos outros grupos', () => {
    const b = base();
    const s = createGroup(b, 'gx', input);
    const g = s.groups.find((x) => x.id === 'gx')!;
    expect(b.groups.some((x) => x.color === g.color)).toBe(false);
    expect(s.groups).toHaveLength(b.groups.length + 1);
  });
  it('reaproveita cores quando todas estão em uso', () => {
    let s = base();
    for (let i = 0; i < 6; i++) s = createGroup(s, `n${i}`, input);
    expect(s.groups.at(-1)!.color).toBeTruthy();
  });
  it('nome vazio não cria nada; userId explícito vira o gerente', () => {
    const b = base();
    expect(createGroup(b, 'gx', { ...input, name: '   ' })).toBe(b);
    expect(createGroup(b, 'gx', { ...input, userId: 'u3' }).members.at(-1)!.userId).toBe('u3');
  });
});

describe('entrar por convite a partir do começo limpo', () => {
  const draft = {
    kind: 'weekdays' as const,
    weekdays: [1, 3, 5],
    startTime: '07:00',
    dutyHours: 12,
    label: 'Seg, qua, sex',
  };
  it('pedido cria membro pendente; aprovar ativa o membro e gera plantões', () => {
    const b = base();
    const { state: pending, id } = requestPattern(b, 'prX', { groupId: 'g1', kind: 'join', pattern: draft });
    expect(id).toBe('prX');
    expect(groupsForUser(pending, CURRENT_USER_ID)).toEqual([]);
    const ok = decidePattern(pending, 'prX', { decision: 'approved' });
    expect(groupsForUser(ok, CURRENT_USER_ID).map((g) => g.id)).toEqual(['g1']);
    expect(pending.members.find((m) => m.userId === CURRENT_USER_ID)).toMatchObject({
      role: 'member',
      status: 'pending',
    });
    expect(roleIn(ok, 'g1', CURRENT_USER_ID)).toBe('member');
    expect(ok.shifts.some((x) => x.assignedUserId === CURRENT_USER_ID && x.groupId === 'g1')).toBe(true);
  });
  it('recusar remove o membro pendente', () => {
    const { state: pending } = requestPattern(base(), 'prX', { groupId: 'g1', kind: 'join', pattern: draft });
    const no = decidePattern(pending, 'prX', { decision: 'rejected' });
    expect(no.members.some((m) => m.userId === CURRENT_USER_ID)).toBe(false);
  });
  it('gerente do grupo criado aplica a escala direto, sem pedido', () => {
    const s = createGroup(base(), 'gx', input);
    const r = requestPattern(s, 'p1', { groupId: 'gx', kind: 'change', pattern: draft });
    expect(r.applied).toBe(true);
    expect(r.state.patternRequests.some((x) => x.groupId === 'gx')).toBe(false);
  });
});
