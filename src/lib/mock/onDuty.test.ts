import { describe, expect, it } from 'vitest';
import { createGroup, createPattern, setMemberRole, setMyOnDuty } from './actions';
import { withoutUserData } from '@/test/cleanStart';
import { freeMembersForState } from './internal';
import { scheduleOverview } from './scheduleSelectors';
import { CURRENT_USER_ID, createSeedState, SEED_NOW } from './seed';
import {
  dutyGroupsForUser,
  dutyMembersOfGroup,
  freeMembersFor,
  isOnDuty,
  isOnDutyIn,
  membersOfGroup,
} from './selectors';
import type { MockState } from '../types';

const draft = { kind: 'cycle' as const, startTime: '07:00', dutyHours: 12, cycleHours: 48, label: '12x36' };
const START = '2026-12-10T07:00:00-03:00';
const END = '2026-12-10T19:00:00-03:00';

/** Seed com u2 (gerente da UTI) só gerenciando. */
const gestao = (s: MockState = createSeedState()): MockState => setMyOnDuty(s, 'g1', 'u2', false);

describe('G-09: quem só gerencia', () => {
  it('isOnDuty: ausente = true; false = só gestão', () => {
    expect(isOnDuty({ groupId: 'g', userId: 'u', role: 'member' })).toBe(true);
    expect(isOnDuty({ groupId: 'g', userId: 'u', role: 'manager', onDuty: false })).toBe(false);
  });

  it('dutyMembersOfGroup, isOnDutyIn e dutyGroupsForUser deixam o gerente "só gestão" de fora', () => {
    const s = gestao();
    expect(membersOfGroup(s, 'g1').some((m) => m.userId === 'u2')).toBe(true);
    expect(dutyMembersOfGroup(s, 'g1').some((m) => m.userId === 'u2')).toBe(false);
    expect(dutyMembersOfGroup(s, 'g1').length).toBe(membersOfGroup(s, 'g1').length - 1);
    expect(isOnDutyIn(s, 'g1', 'u2')).toBe(false);
    expect(isOnDutyIn(s, 'g1', 'u3')).toBe(true);
    expect(isOnDutyIn(s, 'g1', 'nao-e-membro')).toBe(false);
    expect(dutyGroupsForUser(s, 'u2').map((g) => g.id)).not.toContain('g1');
    expect(dutyGroupsForUser(createSeedState(), 'u2').map((g) => g.id)).toContain('g1');
  });

  it('candidatos a extra e colegas de troca não incluem quem só gerencia', () => {
    const s = gestao();
    expect(freeMembersFor(s, 'g1', START, END).some((m) => m.user.id === 'u2')).toBe(false);
    expect(freeMembersFor(createSeedState(), 'g1', START, END).some((m) => m.user.id === 'u2')).toBe(true);
    expect(freeMembersForState(s, 'g1', START, END).some((m) => m.userId === 'u2')).toBe(false);
  });

  it('createGroup grava onDuty (padrão true)', () => {
    const base = withoutUserData(createSeedState(), CURRENT_USER_ID);
    const input = { name: 'Gestão', dayStart: '07:00', nightStart: '19:00', minStaffDay: 2, minStaffNight: 1 };
    const off = createGroup(base, 'gx', { ...input, onDuty: false });
    expect(isOnDutyIn(off, 'gx', CURRENT_USER_ID)).toBe(false);
    expect(isOnDutyIn(createGroup(base, 'gy', input), 'gy', CURRENT_USER_ID)).toBe(true);
  });

  it('só gerente pode deixar de fazer plantão; sem mudança devolve o mesmo estado', () => {
    const s = createSeedState();
    expect(setMyOnDuty(s, 'g1', 'u3', false)).toBe(s);
    expect(setMyOnDuty(s, 'g1', 'u2', true)).toBe(s);
    expect(setMyOnDuty(s, 'g1', 'nao-e-membro', false)).toBe(s);
    expect(setMyOnDuty(gestao(s), 'g1', 'u2', true).members.find((m) => m.userId === 'u2')?.onDuty).toBe(true);
  });

  it('desligar desativa a escala e remove só os plantões futuros sem troca; passados e trocados ficam', () => {
    const base = createPattern(createSeedState(), 'px', { ...draft, userId: 'u2', groupId: 'g1' });
    const mine = base.shifts.filter((x) => x.scheduleId === 'px');
    const future = mine.filter((x) => new Date(x.startsAt) >= SEED_NOW);
    const past = mine.filter((x) => new Date(x.startsAt) < SEED_NOW);
    expect(future.length).toBeGreaterThan(0);
    const traded = future[0]!;
    const s = setMyOnDuty(
      { ...base, shifts: base.shifts.map((x) => (x.id === traded.id ? { ...x, swapRequestId: 'sw' } : x)) },
      'g1',
      'u2',
      false,
    );
    expect(s.patterns.find((p) => p.id === 'px')?.active).toBe(false);
    const left = s.shifts.filter((x) => x.scheduleId === 'px').map((x) => x.id);
    expect(left).toContain(traded.id);
    past.forEach((x) => expect(left).toContain(x.id));
    expect(left.length).toBe(past.length + 1);
  });

  it('rebaixar a membro volta onDuty para true', () => {
    const s = setMemberRole(gestao(), 'g1', 'u2', 'member');
    expect(s.members.find((m) => m.groupId === 'g1' && m.userId === 'u2')).toMatchObject({
      role: 'member',
      onDuty: true,
    });
  });

  it('Minha escala informa se a pessoa faz plantão no grupo', () => {
    expect(scheduleOverview(gestao(), 'u2').find((r) => r.group.id === 'g1')?.onDuty).toBe(false);
    expect(scheduleOverview(createSeedState(), 'u2').find((r) => r.group.id === 'g1')?.onDuty).toBe(true);
  });
});
