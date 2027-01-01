import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../mock/emptyState';
import type { Shift } from '../types';
import { yearOverview } from './yearOverview';

let n = 0;
const shift = (start: Date, over: Partial<Shift> = {}): Shift => ({
  id: `s${n++}`,
  groupId: 'g1',
  originalUserId: 'u1',
  assignedUserId: 'u1',
  startsAt: start.toISOString(),
  endsAt: new Date(start.getTime() + 12 * 3_600_000).toISOString(),
  period: 'day',
  kind: 'regular',
  status: 'scheduled',
  ...over,
});

describe('yearOverview', () => {
  const state = {
    ...createEmptyState(),
    shifts: [
      shift(new Date(2026, 11, 31, 19)), // começa no ano anterior
      shift(new Date(2027, 0, 1, 7)),
      shift(new Date(2027, 0, 5, 7), { status: 'day_off' }),
      shift(new Date(2027, 0, 9, 7), { assignedUserId: 'u2' }),
      shift(new Date(2027, 11, 31, 19), { groupId: 'g2' }),
      shift(new Date(2028, 0, 1, 7)),
    ],
  };
  const query = { year: new Date(2027, 5, 10), now: new Date(2027, 5, 10) };

  it('conta os plantões de cada um dos 12 meses, pelo dia em que começam', () => {
    const { months, total } = yearOverview(state, 'u1', query);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ month: new Date(2027, 0, 1), shifts: 1 });
    expect(months[11]).toEqual({ month: new Date(2027, 11, 1), shifts: 1 });
    expect(total).toBe(2);
  });

  it('respeita o filtro de escala', () => {
    expect(yearOverview(state, 'u1', { ...query, groupId: 'g2' }).total).toBe(1);
  });
});
