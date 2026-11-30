import { describe, expect, it } from 'vitest';
import { isAvailable, type AvailabilityState } from './availability';
import type { Shift } from '../types';

const sh = (id: string, user: string, start: Date, hours = 12, over: Partial<Shift> = {}): Shift => ({
  id, groupId: 'g1', originalUserId: user, assignedUserId: user,
  startsAt: start.toISOString(), endsAt: new Date(start.getTime() + hours * 3600000).toISOString(),
  period: 'day', kind: 'regular', status: 'scheduled', ...over,
});
const state = (shifts: Shift[], personalEvents: AvailabilityState['personalEvents'] = []): AvailabilityState => ({
  shifts, personalEvents, absences: [],
});
const at = (d: number, h: number) => new Date(2026, 11, d, h);

describe('isAvailable', () => {
  const s = state([sh('a', 'u1', at(1, 7))]);

  it('livre quando não há conflito', () => {
    expect(isAvailable('u1', at(3, 7), at(3, 19), s, 11)).toEqual({ ok: true });
  });
  it('overlap', () => {
    expect(isAvailable('u1', at(1, 15), at(2, 3), s, 11)).toEqual({ ok: false, reason: 'overlap' });
  });
  it('descanso mínimo: turno colado depois e antes', () => {
    expect(isAvailable('u1', at(1, 19), at(2, 7), s, 11)).toEqual({ ok: false, reason: 'rest' });
    expect(isAvailable('u1', at(0 + 0, 19), at(1, 7), s, 11).reason).toBe('rest');
    // 12h de descanso (>= 11h) ok
    expect(isAvailable('u1', at(2, 7), at(2, 19), s, 11).ok).toBe(true);
    // mas não com mínimo de 13h
    expect(isAvailable('u1', at(2, 7), at(2, 19), s, 13).reason).toBe('rest');
  });
  it('considera plantões de outro grupo', () => {
    const other = state([sh('b', 'u1', at(5, 7), 12, { groupId: 'g2' })]);
    expect(isAvailable('u1', at(5, 10), at(5, 12), other, 11).reason).toBe('overlap');
  });
  it('ignora plantões de outros usuários, cancelados e faltas', () => {
    const st = state([
      sh('c', 'u2', at(1, 7)),
      sh('d', 'u1', at(1, 7), 12, { status: 'cancelled' }),
    ]);
    expect(isAvailable('u1', at(1, 7), at(1, 19), st, 11).ok).toBe(true);
  });
  it('evento pessoal bloqueia', () => {
    const st = state([], [
      { id: 'e', userId: 'u1', title: 'x', startsAt: at(4, 10).toISOString(), endsAt: at(4, 12).toISOString(), allDay: false, source: 'manual' },
    ]);
    expect(isAvailable('u1', at(4, 7), at(4, 19), st, 11)).toEqual({ ok: false, reason: 'personal' });
    expect(isAvailable('u2', at(4, 7), at(4, 19), st, 11).ok).toBe(true);
  });
  it('falta/atestado declarado bloqueia', () => {
    const st: AvailabilityState = {
      shifts: [sh('f', 'u1', at(6, 7), 12, { status: 'absent' })],
      personalEvents: [],
      absences: [{ id: 'ab', shiftId: 'f', userId: 'u1', type: 'absence', createdAt: at(1, 8).toISOString() }],
    };
    expect(isAvailable('u1', at(6, 7), at(6, 19), st, 11)).toEqual({ ok: false, reason: 'absence' });
  });
  it('ignoreShiftIds permite trocar um plantão adjacente', () => {
    expect(isAvailable('u1', at(1, 19), at(2, 7), s, 11, { ignoreShiftIds: ['a'] }).ok).toBe(true);
  });
});
