import { describe, expect, it } from 'vitest';
import type { GroupMember, Shift } from '../types';
import { absenceTimingError, canManageAbsence, canSeeAbsenceType, isMaskedAbsence } from './absenceRules';

const NOW = new Date('2026-12-05T12:00:00Z');
const members = [
  { groupId: 'g', userId: 'dono', role: 'member' },
  { groupId: 'g', userId: 'gerente', role: 'manager' },
  { groupId: 'g', userId: 'colega', role: 'member' },
  { groupId: 'outro', userId: 'gerente-de-fora', role: 'manager' },
] as GroupMember[];
const shift = (status: Shift['status']) => ({ groupId: 'g', assignedUserId: 'dono', status }) as Shift;

describe('absenceTimingError', () => {
  it('falta só depois do início do plantão', () => {
    expect(absenceTimingError('absence', '2026-12-05T13:00:00Z', NOW)).toMatch(/depois que o plantão começa/);
    expect(absenceTimingError('absence', '2026-12-05T12:00:00Z', NOW)).toBeUndefined();
    expect(absenceTimingError('absence', '2026-12-04T07:00:00Z', NOW)).toBeUndefined();
  });
  it('atestado vale a qualquer momento, inclusive em plantão futuro', () => {
    expect(absenceTimingError('medical_certificate', '2026-12-20T13:00:00Z', NOW)).toBeUndefined();
  });
});

describe('quem vê o tipo e quem pode mexer (V-06)', () => {
  const state = { members };
  it('a pessoa e os gerentes do grupo; colegas e gerente de outro grupo não', () => {
    expect(canSeeAbsenceType(state, shift('absent'), 'dono')).toBe(true);
    expect(canSeeAbsenceType(state, shift('absent'), 'gerente')).toBe(true);
    expect(canSeeAbsenceType(state, shift('absent'), 'colega')).toBe(false);
    expect(canSeeAbsenceType(state, shift('absent'), 'gerente-de-fora')).toBe(false);
    expect(canManageAbsence(state, shift('absent'), 'gerente')).toBe(true);
  });
  it('só falta/atestado são mascarados para quem não pode ver o tipo', () => {
    expect(isMaskedAbsence(state, shift('medical_leave'), 'colega')).toBe(true);
    expect(isMaskedAbsence(state, shift('absent'), 'colega')).toBe(true);
    expect(isMaskedAbsence(state, shift('absent'), 'dono')).toBe(false);
    expect(isMaskedAbsence(state, shift('day_off'), 'colega')).toBe(false);
    expect(isMaskedAbsence(state, shift('scheduled'), 'colega')).toBe(false);
  });
});
