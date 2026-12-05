import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import * as api from '../groups/api';
import type { MockState } from '../types';
import { createLocalMigration } from './localMigration';

vi.mock('sonner', () => ({ toast: vi.fn() }));
vi.mock('../groups/api');
const mocked = vi.mocked(api);

const ME = 'auth-me';
const state = {
  groups: [{ id: 'g1', name: 'UTI' }],
  patterns: [
    {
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
    },
  ],
} as unknown as MockState;
const session = {
  authUserId: ME,
  snapshot: {
    groups: [{ id: 'g1' }],
    members: [{ group_id: 'g1', user_id: ME, role: 'member', on_duty: true }],
    joinRequests: [],
    patterns: [],
    patternRequests: [],
    people: [],
  },
} as never;

beforeEach(() => vi.resetAllMocks());

describe('createLocalMigration', () => {
  it('envia a escala local uma vez, avisa e recarrega', async () => {
    mocked.requestPatternRemote.mockResolvedValue({ ok: true, data: { applied: false, id: 'r1' } });
    const refresh = vi.fn(async () => {});
    const run = createLocalMigration({ getState: () => state, getOwner: () => ME, refresh });
    await run(session);
    await run(session);
    expect(mocked.requestPatternRemote).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('Sua escala em UTI foi enviada ao gerente.');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('gerente que aplica direto recebe o aviso de "salva no grupo"', async () => {
    mocked.requestPatternRemote.mockResolvedValue({ ok: true, data: { applied: true, id: 'p9' } });
    const run = createLocalMigration({ getState: () => state, getOwner: () => ME, refresh: async () => {} });
    await run(session);
    expect(toast).toHaveBeenCalledWith('Sua escala em UTI foi salva no grupo.');
  });

  it('sem nada a migrar, com falha ou se a conta mudou durante o envio, não avisa nem recarrega', async () => {
    const refresh = vi.fn(async () => {});
    const nothing = createLocalMigration({ getState: () => ({ ...state, patterns: [] }), getOwner: () => ME, refresh });
    await nothing(session);
    mocked.requestPatternRemote.mockResolvedValue({ ok: false, error: 'x' });
    await createLocalMigration({ getState: () => state, getOwner: () => ME, refresh })(session);
    mocked.requestPatternRemote.mockResolvedValue({ ok: true, data: { applied: true, id: 'p9' } });
    let owner = ME;
    const changing = createLocalMigration({
      getState: () => state,
      getOwner: () => owner,
      refresh,
    });
    mocked.requestPatternRemote.mockImplementation(async () => {
      owner = 'outro';
      return { ok: true, data: { applied: true, id: 'p9' } };
    });
    await changing(session);
    expect(toast).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
});
