import { describe, expect, it, vi } from 'vitest';
import { loadRemoteSession } from './sync';

const snapshot = { groups: [], members: [], joinRequests: [], people: [] };

describe('loadRemoteSession', () => {
  it('sem sessão devolve session null e não busca', async () => {
    const fetch = vi.fn();
    expect(await loadRemoteSession({ userId: async () => null, fetch })).toEqual({ ok: true, session: null });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('com sessão devolve snapshot e usuário', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, data: snapshot });
    expect(await loadRemoteSession({ userId: async () => 'a1', fetch })).toEqual({
      ok: true,
      session: { snapshot, authUserId: 'a1' },
    });
  });

  it('erro (devolvido ou lançado) não lança', async () => {
    const bad = vi.fn().mockResolvedValue({ ok: false, error: 'x' });
    expect(await loadRemoteSession({ userId: async () => 'a1', fetch: bad })).toEqual({ ok: false, error: 'x' });
    const r = await loadRemoteSession({
      userId: async () => {
        throw new Error('net');
      },
    });
    expect(r).toEqual({ ok: false, error: 'net' });
  });
});
