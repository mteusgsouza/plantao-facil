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
  it('dobra dia + noite (emendado) é permitida, com aviso', () => {
    expect(isAvailable('u1', at(1, 19), at(2, 7), s, 0)).toEqual({ ok: true, warnings: ['double'] });
    expect(isAvailable('u1', at(0, 19), at(1, 7), s, 0)).toEqual({ ok: true, warnings: ['double'] });
  });
  it('sobreposição parcial bloqueia (07–19 vs 13–01)', () => {
    expect(isAvailable('u1', at(1, 13), at(2, 1), s, 0)).toEqual({ ok: false, reason: 'overlap' });
    expect(isAvailable('u1', at(0, 20), at(1, 8), s, 0)).toEqual({ ok: false, reason: 'overlap' });
  });
  it('horários personalizados: 07–13 e 13–19 é válido', () => {
    const st = state([sh('h', 'u1', at(3, 7), 6)]);
    expect(isAvailable('u1', at(3, 13), at(3, 19), st, 0)).toEqual({ ok: true, warnings: ['double'] });
    expect(isAvailable('u1', at(3, 12), at(3, 19), st, 0).reason).toBe('overlap');
  });
  it('descanso mínimo é só aviso', () => {
    expect(isAvailable('u1', at(2, 7), at(2, 19), s, 11)).toEqual({ ok: true });
    expect(isAvailable('u1', at(2, 7), at(2, 19), s, 13)).toEqual({ ok: true, warnings: ['rest'] });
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
    expect(isAvailable('u1', at(1, 8), at(1, 19), s, 11, { ignoreShiftIds: ['a'] })).toEqual({ ok: true });
  });
});
