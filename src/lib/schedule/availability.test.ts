import { describe, expect, it } from 'vitest';
import { isAvailable, type AvailabilityState } from './availability';
import type { Shift } from '../types';

const sh = (id: string, user: string, start: Date, hours = 12, over: Partial<Shift> = {}): Shift => ({
  id,
  groupId: 'g1',
  originalUserId: user,
  assignedUserId: user,
  startsAt: start.toISOString(),
  endsAt: new Date(start.getTime() + hours * 3600000).toISOString(),
  period: 'day',
  kind: 'regular',
  status: 'scheduled',
  ...over,
});
const state = (shifts: Shift[], personalEvents: AvailabilityState['personalEvents'] = []): AvailabilityState => ({
  shifts,
  personalEvents,
  absences: [],
});
const at = (d: number, h: number) => new Date(2026, 11, d, h);

describe('isAvailable', () => {
  const s = state([sh('a', 'u1', at(1, 7))]);

  it('livre quando não há conflito', () => {
    expect(isAvailable({ userId: 'u1', startsAt: at(3, 7), endsAt: at(3, 19) }, s, { minRestHours: 11 })).toEqual({
      ok: true,
    });
  });
  it('overlap', () => {
    expect(isAvailable({ userId: 'u1', startsAt: at(1, 15), endsAt: at(2, 3) }, s, { minRestHours: 11 })).toEqual({
      ok: false,
      reason: 'overlap',
    });
  });
  it('dobra dia + noite (emendado) é permitida, com aviso', () => {
    expect(isAvailable({ userId: 'u1', startsAt: at(1, 19), endsAt: at(2, 7) }, s)).toEqual({
      ok: true,
      warnings: ['double'],
    });
    expect(isAvailable({ userId: 'u1', startsAt: at(0, 19), endsAt: at(1, 7) }, s)).toEqual({
      ok: true,
      warnings: ['double'],
    });
  });
  it('sobreposição parcial bloqueia (07–19 vs 13–01)', () => {
    expect(isAvailable({ userId: 'u1', startsAt: at(1, 13), endsAt: at(2, 1) }, s)).toEqual({
      ok: false,
      reason: 'overlap',
    });
    expect(isAvailable({ userId: 'u1', startsAt: at(0, 20), endsAt: at(1, 8) }, s)).toEqual({
      ok: false,
      reason: 'overlap',
    });
  });
  it('horários personalizados: 07–13 e 13–19 é válido', () => {
    const st = state([sh('h', 'u1', at(3, 7), 6)]);
    expect(isAvailable({ userId: 'u1', startsAt: at(3, 13), endsAt: at(3, 19) }, st)).toEqual({
      ok: true,
      warnings: ['double'],
    });
    expect(isAvailable({ userId: 'u1', startsAt: at(3, 12), endsAt: at(3, 19) }, st).reason).toBe('overlap');
  });
  it('descanso mínimo é só aviso', () => {
    expect(isAvailable({ userId: 'u1', startsAt: at(2, 7), endsAt: at(2, 19) }, s, { minRestHours: 11 })).toEqual({
      ok: true,
    });
    expect(isAvailable({ userId: 'u1', startsAt: at(2, 7), endsAt: at(2, 19) }, s, { minRestHours: 13 })).toEqual({
      ok: true,
      warnings: ['rest'],
    });
  });
  it('considera plantões de outro grupo', () => {
    const other = state([sh('b', 'u1', at(5, 7), 12, { groupId: 'g2' })]);
    expect(
      isAvailable({ userId: 'u1', startsAt: at(5, 10), endsAt: at(5, 12) }, other, { minRestHours: 11 }).reason,
    ).toBe('overlap');
  });
  it('ignora plantões de outros usuários, cancelados e faltas', () => {
    const st = state([sh('c', 'u2', at(1, 7)), sh('d', 'u1', at(1, 7), 12, { status: 'cancelled' })]);
    expect(isAvailable({ userId: 'u1', startsAt: at(1, 7), endsAt: at(1, 19) }, st, { minRestHours: 11 }).ok).toBe(
      true,
    );
  });
  describe('evento pessoal', () => {
    const ev = {
      id: 'e',
      userId: 'u1',
      title: 'Consulta',
      startsAt: at(4, 10).toISOString(),
      endsAt: at(4, 12).toISOString(),
      allDay: false,
      source: 'manual' as const,
    };
    const st = state([], [ev]);
    const slot = { userId: 'u1', startsAt: at(4, 7), endsAt: at(4, 19) };
    it('nunca bloqueia e é ignorado por padrão', () => {
      expect(isAvailable(slot, st, { minRestHours: 11 })).toEqual({ ok: true });
    });
    it('com includePersonal vira aviso e traz os eventos', () => {
      expect(isAvailable(slot, st, { includePersonal: true })).toEqual({
        ok: true,
        warnings: ['personal'],
        personalConflicts: [ev],
      });
    });
    it('avaliar outra pessoa não considera nem expõe o evento do usuário', () => {
      expect(isAvailable({ ...slot, userId: 'u2' }, st, { includePersonal: true })).toEqual({ ok: true });
    });
    it('sem sobreposição de horário, sem aviso', () => {
      const r = isAvailable({ userId: 'u1', startsAt: at(4, 12), endsAt: at(4, 19) }, st, { includePersonal: true });
      expect(r).toEqual({ ok: true });
    });
    it('convive com os outros avisos', () => {
      const s2 = state([sh('x', 'u1', at(3, 19), 12)], [ev]);
      const r = isAvailable(slot, s2, { includePersonal: true });
      expect(r.warnings).toEqual(['double', 'personal']);
    });
  });
  it('falta/atestado declarado bloqueia', () => {
    const st: AvailabilityState = {
      shifts: [sh('f', 'u1', at(6, 7), 12, { status: 'absent' })],
      personalEvents: [],
      absences: [{ id: 'ab', shiftId: 'f', userId: 'u1', type: 'absence', createdAt: at(1, 8).toISOString() }],
    };
    expect(isAvailable({ userId: 'u1', startsAt: at(6, 7), endsAt: at(6, 19) }, st, { minRestHours: 11 })).toEqual({
      ok: false,
      reason: 'absence',
    });
  });
  it('ignoreShiftIds permite trocar um plantão adjacente', () => {
    expect(
      isAvailable({ userId: 'u1', startsAt: at(1, 8), endsAt: at(1, 19) }, s, {
        minRestHours: 11,
        ignoreShiftIds: ['a'],
      }),
    ).toEqual({ ok: true });
  });
});
