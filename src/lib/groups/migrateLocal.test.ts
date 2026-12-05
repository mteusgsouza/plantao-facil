import { describe, expect, it, vi } from 'vitest';
import type { SchedulePattern } from '../types';
import { localPatternsToMigrate, planLocalPatternMigration, runLocalMigration } from './migrateLocal';
import type { RemoteSnapshot } from './rows';

const ME = 'auth-me';
const local = (over: Partial<SchedulePattern> = {}): SchedulePattern => ({
  id: 'p1',
  userId: 'u1',
  groupId: 'g1',
  kind: 'cycle',
  startTime: '07:00',
  anchorStart: '2026-12-01T10:00:00.000Z',
  dutyHours: 12,
  cycleHours: 48,
  label: '12x36',
  active: true,
  ...over,
});
const snap = (over: Partial<RemoteSnapshot> = {}): RemoteSnapshot => ({
  groups: [{ id: 'g1' } as never, { id: 'g2' } as never],
  members: [
    { group_id: 'g1', user_id: ME, role: 'member', on_duty: true },
    { group_id: 'g2', user_id: ME, role: 'manager', on_duty: false },
  ],
  joinRequests: [],
  patterns: [],
  patternRequests: [],
  people: [],
  ...over,
});

describe('localPatternsToMigrate', () => {
  it('escolhe a regra ativa local de membro que faz plantão e o banco não conhece', () => {
    expect(localPatternsToMigrate({ patterns: [local()] }, snap(), ME)).toHaveLength(1);
  });

  it('ignora regra inativa, de outra pessoa, de grupo de exemplo, de quem só gerencia ou de não membro', () => {
    const patterns = [
      local({ id: 'a', active: false }),
      local({ id: 'b', userId: 'u2' }),
      local({ id: 'c', groupId: 'mock' }),
      local({ id: 'd', groupId: 'g2' }),
    ];
    expect(localPatternsToMigrate({ patterns }, snap(), ME)).toEqual([]);
    expect(localPatternsToMigrate({ patterns: [local()] }, snap({ members: [] }), ME)).toEqual([]);
  });

  it('não migra se o banco já tem regra ou pedido do usuário no grupo (de outra pessoa não conta)', () => {
    const rule = { group_id: 'g1', user_id: ME } as never;
    const other = { group_id: 'g1', user_id: 'someone' } as never;
    expect(localPatternsToMigrate({ patterns: [local()] }, snap({ patterns: [rule] }), ME)).toEqual([]);
    expect(localPatternsToMigrate({ patterns: [local()] }, snap({ patternRequests: [rule] }), ME)).toEqual([]);
    expect(localPatternsToMigrate({ patterns: [local()] }, snap({ patterns: [other] }), ME)).toHaveLength(1);
  });

  it('só uma por grupo', () => {
    expect(localPatternsToMigrate({ patterns: [local(), local({ id: 'p2' })] }, snap(), ME)).toHaveLength(1);
  });
});

describe('planLocalPatternMigration', () => {
  it('monta o PatternDraft com a âncora e o ciclo da regra local', () => {
    expect(
      planLocalPatternMigration({ patterns: [local({ kind: 'weekdays', weekdays: [1, 3] })] }, snap(), ME),
    ).toEqual([
      {
        groupId: 'g1',
        pattern: {
          kind: 'weekdays',
          parity: undefined,
          weekdays: [1, 3],
          startTime: '07:00',
          anchorStart: '2026-12-01T10:00:00.000Z',
          dutyHours: 12,
          cycleHours: 48,
          label: '12x36',
        },
      },
    ]);
  });
});

describe('runLocalMigration', () => {
  const plan = planLocalPatternMigration({ patterns: [local()] }, snap(), ME);

  it('envia uma vez, informa se aplicou ou virou pedido e não reenvia', async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, data: { applied: false, id: 'r' } });
    const skip = new Set<string>();
    expect(await runLocalMigration(plan, { send, skip })).toEqual([{ groupId: 'g1', applied: false }]);
    expect(await runLocalMigration(plan, { send, skip })).toEqual([]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('falha não gera aviso nem nova tentativa na sessão', async () => {
    const send = vi.fn().mockResolvedValue({ ok: false, error: 'x' });
    const skip = new Set<string>();
    expect(await runLocalMigration(plan, { send, skip })).toEqual([]);
    await runLocalMigration(plan, { send, skip });
    expect(send).toHaveBeenCalledTimes(1);
  });
});
