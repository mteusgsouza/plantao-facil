import { describe, expect, it } from 'vitest';
import { requestPattern } from './actions';
import { scheduleOverview } from './scheduleSelectors';
import { createSeedState } from './seed';

const draft = { kind: 'cycle' as const, startTime: '19:00', dutyHours: 12, cycleHours: 48, label: '12x36' };

describe('scheduleOverview', () => {
  it('uma linha por grupo com escala atual, aprovador e papel', () => {
    const rows = scheduleOverview(createSeedState(), 'u1');
    expect(rows.map((r) => r.group.id)).toEqual(['g1', 'g2']);
    expect(rows[0]).toMatchObject({ isManager: false });
    expect(rows[0]!.pattern?.label).toBe('12x36');
    expect(rows[0]!.approver?.id).toBe('u2');
    expect(rows[0]!.request).toBeUndefined();
  });
  it('gerente não é o próprio aprovador', () => {
    const rows = scheduleOverview(createSeedState(), 'u2');
    expect(rows[0]).toMatchObject({ isManager: true, approver: undefined });
  });
  it('mostra o pedido pendente', () => {
    const { state } = requestPattern(createSeedState(), 'r', {
      userId: 'u1',
      groupId: 'g1',
      kind: 'change',
      pattern: draft,
    });
    expect(scheduleOverview(state, 'u1')[0]!.request?.id).toBe('r');
  });
});
