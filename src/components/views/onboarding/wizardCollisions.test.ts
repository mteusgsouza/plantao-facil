import { describe, expect, it } from 'vitest';
import type { Group, MockState, Shift } from '@/lib/types';
import { createEmptyState } from '@/lib/mock/emptyState';
import { shiftHints } from './wizardCollisions';

const now = new Date(2027, 0, 1, 5);
const grp = (over: Partial<Group>): Group => ({
  id: 'novo',
  name: 'Novo',
  timezone: 'America/Sao_Paulo',
  dayStart: '07:00',
  nightStart: '19:00',
  color: 'teal',
  minStaffDay: 0,
  minStaffNight: 0,
  minRestHours: 0,
  minChangeNoticeHours: 0,
  ...over,
});
/** Plantão diurno todo dia: qualquer escala diurna nova bate com ele. */
const busy = Array.from({ length: 40 }, (_, i): Shift => ({
  id: `s${i}`,
  groupId: 'outro',
  originalUserId: 'me',
  assignedUserId: 'me',
  kind: 'regular',
  status: 'scheduled',
  period: 'day',
  startsAt: new Date(2027, 0, 1 + i, 7).toISOString(),
  endsAt: new Date(2027, 0, 1 + i, 19).toISOString(),
  history: [],
}));
const hints = (group: Group) => {
  const state: MockState = { ...createEmptyState(), groups: [group, grp({ id: 'outro', name: 'UTI' })], shifts: busy };
  return shiftHints({ state, userId: 'me', now, group, type: 'even', cycle: null, weekdays: [] });
};

describe('shiftHints', () => {
  it('escala de grupo: avisa no turno que bate (ali a sobreposição impede salvar)', () => {
    expect(hints(grp({}))).toEqual({ day: expect.stringContaining('bate com seu plantão no grupo UTI') });
  });
  it('escala pessoal: nada no cartão, porque dá para salvar e a revisão mostra os dias (L-08)', () => {
    expect(hints(grp({ personal: true }))).toEqual({});
  });
});
