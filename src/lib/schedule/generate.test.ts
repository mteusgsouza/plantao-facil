import { describe, expect, it } from 'vitest';
import { generateShifts, periodAt, shiftId, startOfShiftId } from './generate';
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
const pattern = (anchor: Date, over: Partial<SchedulePattern> = {}): SchedulePattern => ({
  id: 'p1',
  userId: 'u1',
  groupId: 'g',
  kind: 'cycle',
  startTime: '07:00',
  anchorStart: anchor.toISOString(),
  dutyHours: 12,
  cycleHours: 48,
  label: '12x36',
  active: true,
  ...over,
});

describe('generateShifts', () => {
  it('12x36 diurno: um plantão a cada 2 dias, 07h-19h', () => {
    const p = pattern(new Date(2026, 11, 1, 7));
    const s = generateShifts(p, group, new Date(2026, 11, 1), new Date(2026, 11, 8));
    expect(s.map((x) => new Date(x.startsAt).getDate())).toEqual([1, 3, 5, 7]);
    for (const x of s) {
      expect(x.period).toBe('day');
      expect(new Date(x.startsAt).getHours()).toBe(7);
      expect(new Date(x.endsAt).getHours()).toBe(19);
      expect(x.kind).toBe('regular');
      expect(x.status).toBe('scheduled');
      expect(x.originalUserId).toBe('u1');
      expect(x.assignedUserId).toBe('u1');
    }
  });

  it('12x36 noturno: período night e fim no dia seguinte 07h', () => {
    const p = pattern(new Date(2026, 11, 1, 19));
    const s = generateShifts(p, group, new Date(2026, 11, 1), new Date(2026, 11, 6));
    expect(s).toHaveLength(3);
    expect(s[0]!.period).toBe('night');
    expect(new Date(s[0]!.endsAt).getDate()).toBe(2);
    expect(new Date(s[0]!.endsAt).getHours()).toBe(7);
  });

  it('atravessa a virada de mês mantendo o ciclo de 48h', () => {
    const p = pattern(new Date(2026, 10, 29, 7));
    const s = generateShifts(p, group, new Date(2026, 10, 28), new Date(2026, 11, 5));
    expect(s.map((x) => [new Date(x.startsAt).getMonth(), new Date(x.startsAt).getDate()])).toEqual([
      [10, 29],
      [11, 1],
      [11, 3],
    ]);
  });

  it('não gera nada antes da âncora', () => {
    const p = pattern(new Date(2026, 11, 10, 7));
    const s = generateShifts(p, group, new Date(2026, 11, 1), new Date(2026, 11, 12));
    expect(s.map((x) => new Date(x.startsAt).getDate())).toEqual([10]);
  });

  it('inclui plantão noturno iniciado antes de `from` que ainda se sobrepõe à janela', () => {
    const p = pattern(new Date(2026, 11, 1, 19));
    const s = generateShifts(p, group, new Date(2026, 11, 2, 0), new Date(2026, 11, 2, 12));
    expect(s).toHaveLength(1);
    expect(new Date(s[0]!.startsAt).getDate()).toBe(1);
  });

  it('ids são determinísticos e únicos', () => {
    const p = pattern(new Date(2026, 11, 1, 7));
    const a = generateShifts(p, group, new Date(2026, 11, 1), new Date(2027, 0, 1));
    const b = generateShifts(p, group, new Date(2026, 11, 1), new Date(2027, 0, 1));
    expect(a.map((x) => x.id)).toEqual(b.map((x) => x.id));
    expect(new Set(a.map((x) => x.id)).size).toBe(a.length);
  });

  const parity = (parity: 'even' | 'odd', over: Partial<SchedulePattern> = {}): SchedulePattern => ({
    id: 'pp',
    userId: 'u1',
    groupId: 'g',
    kind: 'parity',
    parity,
    startTime: '19:00',
    anchorStart: new Date(2026, 10, 1).toISOString(),
    dutyHours: 12,
    cycleHours: 48,
    label: 'Dias pares',
    active: true,
    ...over,
  });
  const dm = (x: { startsAt: string }) => [new Date(x.startsAt).getMonth(), new Date(x.startsAt).getDate()];

  it('dias pares em dezembro: 2, 4, ..., 30, noturno', () => {
    const s = generateShifts(parity('even'), group, new Date(2026, 11, 1, 8), new Date(2027, 0, 1));
    expect(s.map((x) => new Date(x.startsAt).getDate())).toEqual(Array.from({ length: 15 }, (_, i) => 2 * (i + 1)));
    expect(s.every((x) => x.period === 'night' && new Date(x.endsAt).getHours() === 7)).toBe(true);
  });

  it('dias impares de dez para jan: 31/12 e 01/01 ambos entram', () => {
    const s = generateShifts(parity('odd'), group, new Date(2026, 11, 29, 8), new Date(2027, 0, 4));
    expect(s.map(dm)).toEqual([
      [11, 29],
      [11, 31],
      [0, 1],
      [0, 3],
    ]);
  });

  it('paridade nao gera antes da ancora', () => {
    const s = generateShifts(
      parity('even', { anchorStart: new Date(2026, 11, 10).toISOString() }),
      group,
      new Date(2026, 11, 1),
      new Date(2026, 11, 14),
    );
    expect(s.map((x) => new Date(x.startsAt).getDate())).toEqual([10, 12]);
  });

  it('dias fixos da semana: seg, qua, sex', () => {
    const p = parity('even', { kind: 'weekdays', weekdays: [1, 3, 5], startTime: '07:00', label: 'x' });
    const s = generateShifts(p, group, new Date(2026, 11, 1), new Date(2026, 11, 15));
    expect(s.map((x) => new Date(x.startsAt).getDate())).toEqual([2, 4, 7, 9, 11, 14]);
    expect(s.every((x) => [1, 3, 5].includes(new Date(x.startsAt).getDay()) && x.period === 'day')).toBe(true);
  });
});

describe('startOfShiftId', () => {
  it('lê o dia e a hora de início do id', () => {
    const start = new Date(2031, 1, 28, 19);
    expect(startOfShiftId(shiftId('0b6c_x-1', start))).toEqual(start);
  });
  it('ignora ids de outro tipo e datas impossíveis', () => {
    expect(startOfShiftId('rx_1_2')).toBeUndefined();
    expect(startOfShiftId('sh_p1_2027139907')).toBeUndefined();
    expect(startOfShiftId('')).toBeUndefined();
  });
});

describe('periodAt (P-01)', () => {
  const turns = { dayStart: '07:00', nightStart: '19:00' };
  it.each([
    ['05:00', 'day'],
    ['06:30', 'day'],
    ['07:00', 'day'],
    ['13:00', 'day'],
    ['16:59', 'day'],
    ['17:00', 'night'],
    ['18:30', 'night'],
    ['19:00', 'night'],
    ['00:00', 'night'],
    ['04:59', 'night'],
  ])('%s é %s num grupo 07h/19h', (time, period) => {
    expect(periodAt(time, turns)).toBe(period);
  });

  it('segue os horários do grupo', () => {
    expect(periodAt('17:30', { dayStart: '06:00', nightStart: '18:00' })).toBe('night');
    expect(periodAt('17:30', { dayStart: '08:00', nightStart: '20:00' })).toBe('day');
  });

  it('o plantão gerado das 06h30 às 18h30 é diurno', () => {
    const anchor = new Date(2026, 11, 1, 6, 30);
    const [first] = generateShifts(pattern(anchor, { startTime: '06:30' }), group, anchor, new Date(2026, 11, 2));
    expect(first?.period).toBe('day');
  });
});
