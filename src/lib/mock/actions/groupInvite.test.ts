import { describe, expect, it } from 'vitest';
import { findGroupByInvite } from '../../invite';
import { createSeedState } from '../seed';
import { createGroup } from './groups';

describe('createGroup: código de convite', () => {
  const input = { name: 'Centro Cirúrgico', dayStart: '07:00', nightStart: '19:00', minStaffDay: 2, minStaffNight: 1 };

  it('gera um código único que acha o grupo novo', () => {
    const s = createGroup(createSeedState(), 'g9', input);
    const g = s.groups.find((x) => x.id === 'g9')!;
    expect(g.inviteCode).toMatch(/^CC-\d{4}$/);
    expect(findGroupByInvite(s.groups, g.inviteCode!)?.id).toBe('g9');
  });

  it('não repete o código de grupos existentes', () => {
    const s1 = createGroup(createSeedState(), 'g9', input);
    const s2 = createGroup(s1, 'g9', input);
    const codes = s2.groups.map((g) => g.inviteCode);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('seed: MOV', () => {
  it('tem grupo g3 sem o usuário atual e com gerente', () => {
    const s = createSeedState();
    const mov = s.members.filter((m) => m.groupId === 'g3');
    expect(mov.some((m) => m.userId === 'u1')).toBe(false);
    expect(mov.filter((m) => m.role === 'manager')).toHaveLength(1);
    expect(s.shifts.some((sh) => sh.groupId === 'g3')).toBe(true);
  });
});
