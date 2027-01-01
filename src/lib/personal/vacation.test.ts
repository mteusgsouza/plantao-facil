import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../mock/emptyState';
import type { MockState, Shift } from '../types';
import {
  VACATION_MAX_DAYS,
  lastVacationDay,
  vacationSpan,
  vacationDayCount,
  swapDialogError,
  vacationBlockError,
  vacationChangePlan,
  vacationDays,
  vacationGaps,
  vacationEdge,
  vacationLabel,
  vacationOnDay,
  vacationPlan,
  vacationRangeError,
  vacationsWithin,
} from './vacation';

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

describe('períodos de férias', () => {
  const v = { id: 'v1', from: '2026-12-10', to: '2026-12-24' };

  it('conta e lista os dias, inclusive virando o mês', () => {
    expect(vacationDayCount(v)).toBe(15);
    expect(vacationDays({ from: '2026-12-30', to: '2027-01-02' })).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(vacationDays({ from: '2026-12-10', to: '2026-12-10' })).toEqual(['2026-12-10']);
  });
  it('acha as férias do dia (pontas incluídas) e marca a posição', () => {
    expect(vacationOnDay([v], '2026-12-09')).toBeUndefined();
    expect(vacationOnDay([v], '2026-12-10')).toBe(v);
    expect(vacationOnDay([v], '2026-12-24')).toBe(v);
    expect(vacationOnDay([v], '2026-12-25')).toBeUndefined();
    expect(vacationEdge(v, '2026-12-10')).toBe('start');
    expect(vacationEdge(v, '2026-12-15')).toBe('middle');
    expect(vacationEdge(v, '2026-12-24')).toBe('end');
    expect(vacationEdge({ from: '2026-12-10', to: '2026-12-10' }, '2026-12-10')).toBe('single');
  });
  it('escreve o rótulo do painel do dia', () => {
    expect(vacationLabel(v)).toBe('Férias de 10/12 a 24/12 · 15 dias');
    expect(vacationLabel({ from: '2026-12-10', to: '2026-12-10' })).toBe('Férias em 10/12 · 1 dia');
  });
  it('separa as férias que cabem no intervalo e na escala', () => {
    const g = { id: 'v2', from: '2026-12-12', to: '2026-12-13', groupId: 'gp' };
    const all = [v, g];
    expect(vacationsWithin(all, { from: '2026-12-01', to: '2026-12-31' })).toEqual([v]);
    expect(vacationsWithin(all, { from: '2026-12-01', to: '2026-12-31', groupId: 'gp' })).toEqual([g]);
    expect(vacationsWithin(all, { from: '2026-12-11', to: '2026-12-31' })).toEqual([]);
  });
  it('swapDialogError checa o formulário antes e as férias por último', () => {
    const sh = { startsAt: '2026-12-08T23:00:00.000Z', groupId: 'gp' };
    expect(swapDialogError({ shift: sh, day: '2026-12-15', vacations: [v] })).toMatch(/com quem/);
    expect(swapDialogError({ shift: sh, contactId: 'c', day: '2026-12-15', vacations: [v] })).toMatch(/férias/);
    expect(swapDialogError({ shift: sh, contactId: 'c', day: '2026-12-26', vacations: [v] })).toBeUndefined();
  });
  it('bloqueia plantão novo em dia de férias da escala (ou de todas)', () => {
    const only = { id: 'v3', from: '2027-01-05', to: '2027-01-06', groupId: 'gp' };
    expect(vacationBlockError([v], '2026-12-15', 'qualquer')).toMatch(/férias/);
    expect(vacationBlockError([v], '2026-12-25', 'gp')).toBeUndefined();
    expect(vacationBlockError([only], '2027-01-05', 'gp')).toMatch(/férias/);
    expect(vacationBlockError([only], '2027-01-05', 'outra')).toBeUndefined();
    expect(vacationBlockError([v], '', 'gp')).toBeUndefined();
  });
});

describe('vacationChangePlan', () => {
  const vac = { id: 'v', from: '2026-12-10', to: '2026-12-14', groupId: 'gp' };
  it('tira a folga do que sai e marca o que entra; o que fica não muda', () => {
    const s = state([shift('a', 10, { status: 'day_off' }), shift('b', 13, { status: 'day_off' }), shift('c', 16)]);
    const plan = vacationChangePlan({
      state: s,
      userId: 'u1',
      vacation: vac,
      range: { from: '2026-12-12', to: '2026-12-17' },
      now: NOW,
    });
    expect(plan.off.map((x) => x.id)).toEqual(['a']);
    expect(plan.on.map((x) => x.id)).toEqual(['c']);
  });
  it('datas inválidas devolvem o erro', () => {
    const plan = vacationChangePlan({
      state: state([]),
      userId: 'u1',
      vacation: vac,
      range: { from: '2026-12-12', to: '2026-12-01' },
      now: NOW,
    });
    expect(plan).toEqual({ off: [], on: [], error: expect.stringMatching(/antes/) });
  });
});

describe('vacationGaps', () => {
  it('acha plantões sem folga dentro das férias da escala (ou de todas)', () => {
    const s = {
      ...state([shift('a', 10), shift('b', 11, { status: 'day_off' }), shift('c', 12, { groupId: 'gp2' })]),
      vacations: [
        { id: 'v', from: '2026-12-10', to: '2026-12-12' },
        { id: 'w', from: '2026-12-10', to: '2026-12-12', groupId: 'gp2' },
      ],
    };
    expect(vacationGaps(s, 'u1', 'gp', NOW)).toEqual([{ vacation: s.vacations[0], onIds: ['a', 'c'] }]);
    expect(vacationGaps(s, 'u1', 'gp2', NOW).map((g) => g.vacation.id)).toEqual(['v', 'w']);
  });
});

describe('dias que precisam de plantões gerados (A-12)', () => {
  it('lastVacationDay é o dia seguinte ao último das férias mais distantes', () => {
    expect(lastVacationDay([])).toBeUndefined();
    const v = [
      { id: 'a', from: '2027-07-01', to: '2027-07-30' },
      { id: 'b', from: '2027-01-01', to: '2027-01-10' },
    ];
    expect(lastVacationDay(v)).toEqual(new Date(2027, 6, 31));
  });
  it('vacationSpan usa o intervalo válido, ou só hoje', () => {
    expect(vacationSpan({ from: '2027-07-01', to: '2027-07-30' }, NOW)).toEqual([
      new Date(2027, 6, 1),
      new Date(2027, 6, 30),
    ]);
    expect(vacationSpan({ from: '2027-07-01', to: '' }, NOW)).toEqual([NOW, NOW]);
  });
});
