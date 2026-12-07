import { describe, expect, it } from 'vitest';
import { createEmptyState } from './emptyState';
import { effectiveActiveGroupId } from './persist';
import { isPersonalGroupId, personalGroupsForUser, teamGroupsForUser } from './selectors';
import type { Group, MockState } from '../types';

const state = (): MockState => ({
  ...createEmptyState(),
  groups: [
    { id: 'gt', name: 'UTI' },
    { id: 'gp', name: 'Hospital X', personal: true },
    { id: 'gp2', personal: true },
  ] as Group[],
  members: ['gt', 'gp', 'gp2'].map((groupId) => ({ groupId, userId: 'u1', role: 'manager' as const })),
});

describe('grupos de equipe x escalas pessoais', () => {
  it('separa por usuário', () => {
    const s = state();
    expect(teamGroupsForUser(s, 'u1').map((g) => g.id)).toEqual(['gt']);
    expect(personalGroupsForUser(s, 'u1').map((g) => g.id)).toEqual(['gp', 'gp2']);
    expect(teamGroupsForUser(s, 'u9')).toEqual([]);
    expect(personalGroupsForUser(s, 'u9')).toEqual([]);
  });
  it('isPersonalGroupId', () => {
    const s = state();
    expect(isPersonalGroupId(s, 'gp')).toBe(true);
    expect(isPersonalGroupId(s, 'gt')).toBe(false);
    expect(isPersonalGroupId(s, 'nada')).toBe(false);
  });
});

describe('effectiveActiveGroupId com escalas pessoais', () => {
  it('nunca devolve grupo pessoal', () => {
    const s = state();
    expect(effectiveActiveGroupId(s, 'u1', 'gp')).toBe('gt');
    expect(effectiveActiveGroupId(s, 'u1', 'gt')).toBe('gt');
    expect(effectiveActiveGroupId(s, 'u1', '')).toBe('gt');
  });
  it('sem grupo de equipe devolve vazio', () => {
    const s = { ...state(), groups: state().groups.filter((g) => g.personal) };
    expect(effectiveActiveGroupId(s, 'u1', 'gp')).toBe('');
  });
});
