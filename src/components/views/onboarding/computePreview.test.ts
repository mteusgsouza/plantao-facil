import { describe, expect, it } from 'vitest';
import { createEmptyState } from '@/lib/mock/emptyState';
import type { Group, MockState, SchedulePattern, Shift } from '@/lib/types';
import { computePreview, previewMonthShifts } from './computePreview';

const NOW = new Date(2026, 11, 1, 9, 0);
const team = {
  id: 'gt',
  name: 'UTI',
  dayStart: '07:00',
  nightStart: '19:00',
  minRestHours: 0,
  timezone: 'America/Sao_Paulo',
} as Group;
const personalGroup = { ...team, id: 'gp', name: 'Hospital X', personal: true } as Group;
const otherTeam = { ...team, id: 'gt2', name: 'Clínica' } as Group;

const pattern: SchedulePattern = {
  id: 'new',
  userId: 'u1',
  groupId: 'gt',
  kind: 'cycle',
  startTime: '07:00',
  anchorStart: new Date(2026, 11, 3, 7).toISOString(),
  dutyHours: 12,
  cycleHours: 48,
  label: '12x36',
  active: true,
};

let n = 0;
const shift = (groupId: string, day: number, over: Partial<Shift> = {}): Shift => ({
  id: `s${n++}`,
  groupId,
  originalUserId: 'u1',
  assignedUserId: 'u1',
  startsAt: new Date(2026, 11, day, 7).toISOString(),
  endsAt: new Date(2026, 11, day, 19).toISOString(),
  period: 'day',
  kind: 'regular',
  status: 'scheduled',
  ...over,
});

const base = (shifts: Shift[]): MockState => ({
  ...createEmptyState(),
  groups: [team, personalGroup, otherTeam],
  members: ['gt', 'gp', 'gt2'].map((groupId) => ({ groupId, userId: 'u1', role: 'member' as const })),
  shifts,
});
const run = (state: MockState, group = team) => computePreview({ state, userId: 'u1', group, pattern, now: NOW });

describe('computePreview: escala pessoal', () => {
  it('plantão pessoal no mesmo horário não bloqueia, só avisa', () => {
    const r = run(base([shift('gp', 3), shift('gp', 5)]));
    expect(r.overlaps).toEqual([]);
    expect(r.blocked).toBe(false);
    expect(r.conflicts).toEqual([]);
    expect(r.personalOverlap).toEqual({ count: 2, names: ['Hospital X'] });
  });

  it('sem sobreposição: contagem zero', () => {
    const r = run(base([shift('gp', 4)]));
    expect(r.personalOverlap).toEqual({ count: 0, names: [] });
  });

  it('plantão de outro grupo de equipe continua bloqueando', () => {
    const r = run(base([shift('gp', 3), shift('gt2', 3)]));
    expect(r.overlaps).toHaveLength(1);
    expect(r.overlaps[0]).toMatchObject({ otherGroup: 'Clínica', otherPersonal: false });
    expect(r.blocked).toBe(true);
    expect(r.personalOverlap.count).toBe(1);
  });

  it('plantão pessoal em folga ou já terminado não conta', () => {
    const past = shift('gp', 3, {
      startsAt: new Date(2026, 10, 20, 7).toISOString(),
      endsAt: new Date(2026, 10, 20, 19).toISOString(),
    });
    const r = run(base([shift('gp', 3, { status: 'day_off' }), past]));
    expect(r.personalOverlap.count).toBe(0);
  });

  it('ao montar a escala pessoal, bater com outra pessoal ou com um grupo só avisa', () => {
    const r = run(base([shift('gp', 3), shift('gt2', 5)]), { ...personalGroup, id: 'gp2', name: 'Outra' } as Group);
    expect(r.overlaps).toHaveLength(2);
    expect(r.overlaps[0]).toMatchObject({ otherGroup: 'Hospital X', otherPersonal: true });
    expect(r.overlaps[1]).toMatchObject({ otherGroup: 'Clínica', otherPersonal: false });
    expect(r.blocked).toBe(false);
    expect(r.personalOverlap).toEqual({ count: 0, names: [] });
  });
});

describe('previewMonthShifts', () => {
  const days = (month: Date) =>
    previewMonthShifts({ group: team, pattern, now: NOW }, month).map((s) => new Date(s.startsAt));

  it('gera qualquer mês, muito além dos dois conferidos', () => {
    const far = days(new Date(2029, 4, 1)).filter((d) => d.getMonth() === 4);
    expect(far.length).toBeGreaterThanOrEqual(15);
    expect(far.every((d) => d.getFullYear() === 2029)).toBe(true);
  });

  it('nada antes do início da escala nem em mês passado', () => {
    expect(days(new Date(2026, 11, 1))[0]).toEqual(new Date(2026, 11, 3, 7));
    expect(days(new Date(2026, 9, 1))).toEqual([]);
  });
});
