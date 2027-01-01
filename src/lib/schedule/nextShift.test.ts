import { describe, expect, it } from 'vitest';
import { generateShifts } from './generate';
import { nextShiftCount, nextShiftOptions, ongoingShiftStart } from './nextShift';
import type { Group, SchedulePattern } from '../types';

const group: Group = {
  id: 'g',
  name: 'G',
  timezone: 'America/Sao_Paulo',
  dayStart: '07:00',
  nightStart: '19:00',
  color: 'teal',
  minStaffDay: 3,
  minStaffNight: 2,
  minRestHours: 11,
  minChangeNoticeHours: 48,
};
const days = (xs: { anchorStart: Date }[]) => xs.map((x) => x.anchorStart.getDate());

describe('nextShiftOptions', () => {
  const early = new Date(2026, 11, 1, 5); // ter 01/12, 05h
  it('24x72 => 4 opções: hoje, amanhã, qui, sex', () => {
    const all = nextShiftOptions({ cycleHours: 96, dutyHours: 24, startTime: '07:00', now: early });
    expect(all[0]!.ongoing).toBe(true); // plantão de 24 h que começou ontem às 07h ainda corre
    expect(all[0]!.label).toBe('Estou de plantão agora');
    const o = all.filter((x) => !x.ongoing);
    expect(days(o)).toEqual([1, 2, 3]); // 04/12 repete a fase do plantão em andamento
    expect(o.map((x) => x.label)).toEqual(['Hoje, ter 01/12', 'Amanhã, qua 02/12', 'Depois de amanhã, qui 03/12']);
    expect(o[2]!.followUps.map((d) => d.getDate())).toEqual([7, 11, 15]);
    expect(o[0]!.shortLabel).toBe('hoje');
  });
  it('12x60 => 3 opções; 12x36 => 2; 12x84 => 4', () => {
    const base = { dutyHours: 12, startTime: '07:00', now: early };
    const count = (cycleHours: number) => nextShiftOptions({ ...base, cycleHours }).filter((x) => !x.ongoing).length;
    expect([count(72), count(48), count(96)]).toEqual([3, 2, 4]);
    expect(nextShiftCount(1)).toBe(2);
  });
  it('noturno em que hoje 19h já passou (e o plantão de ontem terminou): começa amanhã', () => {
    const now = new Date(2026, 11, 1, 21);
    const o = nextShiftOptions({ cycleHours: 48, dutyHours: 12, startTime: '19:00', now });
    expect(o.map((x) => x.ongoing)).toEqual([true, false]);
    expect(days(o)).toEqual([1, 2]); // 03/12 repete a fase do plantão em andamento
    const morning = new Date(2026, 11, 1, 10);
    const o2 = nextShiftOptions({ cycleHours: 48, dutyHours: 12, startTime: '19:00', now: morning });
    expect(days(o2)).toEqual([1, 2]);
  });
  it('diurno em que hoje 07h já passou e o plantão acabou: só amanhã em diante', () => {
    const now = new Date(2026, 11, 1, 20);
    const o = nextShiftOptions({ cycleHours: 48, dutyHours: 12, startTime: '07:00', now });
    expect(days(o)).toEqual([2, 3]);
    expect(o[0]!.label).toBe('Amanhã, qua 02/12');
  });
  it('cycleHours inválido => vazio', () => {
    expect(nextShiftOptions({ cycleHours: 0, dutyHours: 12, startTime: '07:00', now: early })).toEqual([]);
  });
  it('a âncora escolhida gera plantões a cada ciclo', () => {
    const [, , , thu] = nextShiftOptions({ cycleHours: 96, dutyHours: 24, startTime: '07:00', now: early });
    const p: SchedulePattern = {
      id: 'p',
      userId: 'u',
      groupId: 'g',
      kind: 'cycle',
      startTime: '07:00',
      anchorStart: thu!.anchorStart.toISOString(),
      dutyHours: 24,
      cycleHours: 96,
      label: '24x72',
      active: true,
    };
    const s = generateShifts(p, group, new Date(2026, 11, 1), new Date(2026, 11, 14));
    expect(s.map((x) => new Date(x.startsAt).getDate())).toEqual([3, 7, 11]);
  });
});

describe('ongoingShiftStart', () => {
  const input = { dutyHours: 12, startTime: '07:00' };
  it('detecta plantão em andamento hoje e o que virou a madrugada', () => {
    expect(ongoingShiftStart({ ...input, now: new Date(2026, 11, 1, 10) })?.getHours()).toBe(7);
    const night = { dutyHours: 12, startTime: '19:00' };
    const s = ongoingShiftStart({ ...night, now: new Date(2026, 11, 2, 3) });
    expect(s?.getDate()).toBe(1);
  });
  it('null fora do plantão', () => {
    expect(ongoingShiftStart({ ...input, now: new Date(2026, 11, 1, 20) })).toBeNull();
  });
});
