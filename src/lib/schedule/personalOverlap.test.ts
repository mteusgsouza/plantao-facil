import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../mock/emptyState';
import type { Group, MockState, Shift } from '../types';
import { personalOverlaps } from './personalOverlap';

const NOW = new Date(2026, 11, 1, 9, 0);
const group = (id: string, name: string, personal = false): Group =>
  ({ id, name, ...(personal ? { personal: true } : {}) }) as Group;
const member = (groupId: string) => ({ groupId, userId: 'u1', role: 'member' as const, status: 'active' as const });
let n = 0;
const shift = (groupId: string, day: number, hour: number, over: Partial<Shift> = {}): Shift => ({
  id: `s${n++}`,
  groupId,
  originalUserId: 'u1',
  assignedUserId: 'u1',
  startsAt: new Date(2026, 11, day, hour).toISOString(),
  endsAt: new Date(2026, 11, day, hour + 12).toISOString(),
  period: 'day',
  kind: 'regular',
  status: 'scheduled',
  ...over,
});

const base = (shifts: Shift[]): MockState => ({
  ...createEmptyState(),
  groups: [group('gt', 'UTI'), group('gt2', 'Clínica'), group('gp', 'Hospital X', true), group('gp2', 'Outra', true)],
  members: ['gt', 'gt2', 'gp', 'gp2'].map(member),
  shifts,
});

describe('personalOverlaps', () => {
  it('sem plantão de equipe, nada', () => {
    expect(personalOverlaps(base([shift('gp', 5, 7)]), 'u1', NOW)).toEqual([]);
  });

  it('plantões que não batem não geram aviso', () => {
    expect(personalOverlaps(base([shift('gp', 5, 7), shift('gt', 6, 7)]), 'u1', NOW)).toEqual([]);
  });

  it('conta plantões pessoais que batem e junta os nomes das equipes em ordem', () => {
    const s = base([
      shift('gp', 5, 7),
      shift('gp', 7, 7),
      shift('gt', 5, 7),
      shift('gt2', 5, 10),
      shift('gt', 7, 7),
      shift('gp', 20, 7),
    ]);
    const r = personalOverlaps(s, 'u1', NOW);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ count: 2, teamNames: ['Clínica', 'UTI'] });
    expect(r[0]!.group.id).toBe('gp');
  });

  it('ignora folga, extras e plantões além de 60 dias', () => {
    const s = base([
      shift('gp', 5, 7, { status: 'day_off' }),
      shift('gt', 5, 7),
      shift('gp', 8, 7, { kind: 'extra' }),
      shift('gt', 8, 7),
    ]);
    expect(personalOverlaps(s, 'u1', NOW)).toEqual([]);
    const far = base([
      shift('gp', 5, 7, {
        startsAt: new Date(2027, 5, 5, 7).toISOString(),
        endsAt: new Date(2027, 5, 5, 19).toISOString(),
      }),
      shift('gt', 5, 7, {
        startsAt: new Date(2027, 5, 5, 7).toISOString(),
        endsAt: new Date(2027, 5, 5, 19).toISOString(),
      }),
    ]);
    expect(personalOverlaps(far, 'u1', NOW)).toEqual([]);
  });

  it('uma entrada por escala pessoal', () => {
    const s = base([shift('gp', 5, 7), shift('gp2', 9, 7), shift('gt', 5, 7), shift('gt', 9, 7)]);
    expect(personalOverlaps(s, 'u1', NOW).map((r) => r.group.id)).toEqual(['gp', 'gp2']);
  });
});
