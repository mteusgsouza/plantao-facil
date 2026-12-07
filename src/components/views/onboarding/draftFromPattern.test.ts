import { describe, expect, it } from 'vitest';
import type { Group, SchedulePattern } from '@/lib/types';
import { draftFromPattern } from './draftFromPattern';

const NOW = new Date(2026, 11, 1, 9, 0);
const group = { dayStart: '07:00', nightStart: '19:00' } as Group;
const pattern = (over: Partial<SchedulePattern> = {}): SchedulePattern => ({
  id: 'p',
  userId: 'u1',
  groupId: 'gp',
  kind: 'cycle',
  startTime: '07:00',
  anchorStart: new Date(2026, 11, 2, 7).toISOString(),
  dutyHours: 12,
  cycleHours: 48,
  label: '12x36',
  active: true,
  ...over,
});

describe('draftFromPattern', () => {
  it.each([
    [12, 48, '12x36'],
    [24, 96, '24x72'],
    [12, 72, '12x60'],
  ])('ciclo %i/%i vira %s', (dutyHours, cycleHours, type) => {
    expect(draftFromPattern(pattern({ dutyHours, cycleHours }), group, NOW).scale.type).toBe(type);
  });

  it('ciclo desconhecido vira personalizado com trabalho e folga', () => {
    expect(draftFromPattern(pattern({ dutyHours: 6, cycleHours: 30 }), group, NOW).scale).toEqual({
      type: 'custom',
      customWork: 6,
      customRest: 24,
    });
  });

  it('paridade e dias da semana', () => {
    expect(draftFromPattern(pattern({ kind: 'parity', parity: 'odd' }), group, NOW).scale.type).toBe('odd');
    expect(draftFromPattern(pattern({ kind: 'parity', parity: 'even' }), group, NOW).scale.type).toBe('even');
    const d = draftFromPattern(pattern({ kind: 'weekdays', weekdays: [1, 3] }), group, NOW);
    expect(d).toMatchObject({ scale: { type: 'weekdays' }, weekdays: [1, 3], nextAnchor: null });
    expect(draftFromPattern(pattern({ kind: 'weekdays' }), group, NOW).weekdays).toEqual([]);
  });

  it('turno: dia, noite ou outro horário', () => {
    expect(draftFromPattern(pattern(), group, NOW).startKind).toBe('day');
    expect(draftFromPattern(pattern({ startTime: '19:00' }), group, NOW).startKind).toBe('night');
    const other = draftFromPattern(pattern({ startTime: '08:30' }), group, NOW);
    expect(other).toMatchObject({ startKind: 'other', otherTime: '08:30', otherDuration: 12 });
    expect(draftFromPattern(pattern({ kind: 'weekdays', dutyHours: 6 }), group, NOW).startKind).toBe('other');
  });

  it('nextAnchor: próximo plantão na mesma fase do ciclo', () => {
    const d = draftFromPattern(pattern(), group, NOW);
    expect(d.nextAnchor).not.toBeNull();
    const diff = (new Date(d.nextAnchor!).getTime() - new Date(2026, 11, 2, 7).getTime()) / 3_600_000;
    expect(((diff % 48) + 48) % 48).toBe(0);
    expect(new Date(d.nextAnchor!).getTime()).toBeGreaterThanOrEqual(NOW.getTime() - 12 * 3_600_000);
  });
});
