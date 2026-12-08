import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../mock/emptyState';
import type { MockState, Shift } from '../types';
import { VACATION_MAX_DAYS, vacationPlan, vacationRangeError } from './vacation';

const NOW = new Date(2026, 11, 7, 12);

const shift = (id: string, day: number, over: Partial<Shift> = {}): Shift => ({
  id,
  groupId: 'gp',
  originalUserId: 'u1',
  assignedUserId: 'u1',
  startsAt: new Date(2026, 11, day, 7).toISOString(),
  endsAt: new Date(2026, 11, day, 19).toISOString(),
  period: 'day',
  kind: 'regular',
  status: 'scheduled',
  ...over,
});

function state(shifts: Shift[]): MockState {
  return {
    ...createEmptyState(),
    groups: [{ id: 'gp', personal: true }, { id: 'gp2', personal: true }, { id: 'gt' }] as MockState['groups'],
    shifts,
  };
}

describe('vacationRangeError', () => {
  it('aceita intervalo válido, inclusive de um dia só', () => {
    expect(vacationRangeError({ from: '2026-12-10', to: '2026-12-20' })).toBeUndefined();
    expect(vacationRangeError({ from: '2026-12-10', to: '2026-12-10' })).toBeUndefined();
  });
  it('recusa vazio, invertido ou longo demais', () => {
    expect(vacationRangeError({ from: '', to: '2026-12-10' })).toMatch(/primeiro e o último/);
    expect(vacationRangeError({ from: '2026-12-10', to: 'x' })).toMatch(/primeiro e o último/);
    expect(vacationRangeError({ from: '2026-12-10', to: '2026-12-09' })).toMatch(/antes do primeiro/);
    expect(vacationRangeError({ from: '2026-12-01', to: '2027-06-01' })).toMatch(String(VACATION_MAX_DAYS));
  });
});

describe('vacationPlan', () => {
  it('marca os plantões pessoais ativos que começam no intervalo, em ordem', () => {
    const s = state([
      shift('b', 12),
      shift('a', 10),
      shift('fora', 21),
      shift('antes', 9),
      shift('equipe', 11, { groupId: 'gt' }),
      shift('outra', 11, { assignedUserId: 'u2' }),
    ]);
    const plan = vacationPlan(s, 'u1', { from: '2026-12-10', to: '2026-12-20' }, NOW);
    expect(plan.toMark.map((x) => x.id)).toEqual(['a', 'b']);
    expect(plan.marked).toEqual([]);
    expect(plan.error).toBeUndefined();
  });

  it('inclui o último dia inteiro (plantão noturno que começa nele)', () => {
    const s = state([shift('n', 20, { startsAt: new Date(2026, 11, 20, 19).toISOString(), period: 'night' })]);
    expect(vacationPlan(s, 'u1', { from: '2026-12-10', to: '2026-12-20' }, NOW).toMark).toHaveLength(1);
  });

  it('filtra por escala quando pedido', () => {
    const s = state([shift('a', 10), shift('b', 11, { groupId: 'gp2' })]);
    const plan = vacationPlan(s, 'u1', { from: '2026-12-10', to: '2026-12-12', groupId: 'gp2' }, NOW);
    expect(plan.toMark.map((x) => x.id)).toEqual(['b']);
  });

  it('separa folgas já marcadas e deixa de fora o que começou, trocou ou é extra', () => {
    const s = state([
      shift('folga', 10, { status: 'day_off' }),
      shift('comecou', 7, { startsAt: new Date(2026, 11, 7, 7).toISOString() }),
      shift('trocado', 11, { status: 'swapped' }),
      shift('extra', 12, { kind: 'extra' }),
      shift('ok', 13),
    ]);
    const plan = vacationPlan(s, 'u1', { from: '2026-12-07', to: '2026-12-13' }, NOW);
    expect(plan.toMark.map((x) => x.id)).toEqual(['ok']);
    expect(plan.marked.map((x) => x.id)).toEqual(['folga']);
  });

  it('com intervalo inválido devolve o erro e nada para marcar', () => {
    const plan = vacationPlan(state([shift('a', 10)]), 'u1', { from: '2026-12-10', to: '2026-12-01' }, NOW);
    expect(plan).toEqual({ toMark: [], marked: [], error: expect.stringMatching(/antes/) });
  });
});
