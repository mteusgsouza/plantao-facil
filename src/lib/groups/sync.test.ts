import { describe, expect, it, vi } from 'vitest';
import { currentAuthUserId, loadRemoteSession } from './sync';

const getSession = vi.fn();
vi.mock('../supabase/client', () => ({ supabaseBrowser: () => ({ auth: { getSession } }) }));

const snapshot = { groups: [], members: [], joinRequests: [], patterns: [], patternRequests: [], people: [] };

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
    expect(await loadRemoteSession({ userId: async () => 'a1', fetch: bad })).toEqual({
      ok: false,
      error: 'x',
      authUserId: 'a1',
    });
    const r = await loadRemoteSession({
      userId: async () => {
        throw new Error('net');
      },
    });
    expect(r).toEqual({ ok: false, error: 'net' });
  });

  it('falha do snapshot devolve a identidade conhecida', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: false, error: 'boom' });
    const r = await loadRemoteSession({ userId: async () => 'a1', fetch });
    expect(r).toEqual({ ok: false, error: 'boom', authUserId: 'a1' });
  });

  it('troca de conta durante a busca descarta o snapshot e devolve o id novo', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, data: snapshot });
    const userId = vi.fn().mockResolvedValueOnce('a1').mockResolvedValueOnce('b2');
    const r = await loadRemoteSession({ userId, fetch });
    expect(r).toMatchObject({ ok: false, authUserId: 'b2' });
    expect(r).not.toHaveProperty('session');
  });

  it('logout durante a busca devolve authUserId null', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, data: snapshot });
    const userId = vi.fn().mockResolvedValueOnce('a1').mockResolvedValueOnce(null);
    expect(await loadRemoteSession({ userId, fetch })).toMatchObject({ ok: false, authUserId: null });
  });

  it('erro ao reler a identidade depois da busca não devolve identidade', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, data: snapshot });
    const userId = vi.fn().mockResolvedValueOnce('a1').mockRejectedValueOnce(new Error('net'));
    expect(await loadRemoteSession({ userId, fetch })).toEqual({ ok: false, error: 'net' });
  });
});

describe('currentAuthUserId', () => {
  it('erro ao ler a sessão lança (não é logout)', async () => {
    getSession.mockResolvedValue({ data: { session: null }, error: new Error('rede') });
    await expect(currentAuthUserId()).rejects.toThrow('rede');
    expect(await loadRemoteSession()).toEqual({ ok: false, error: 'rede' });
  });

  it('devolve o id da sessão, ou null sem sessão', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } }, error: null });
    expect(await currentAuthUserId()).toBe('u1');
    getSession.mockResolvedValue({ data: { session: null }, error: null });
    expect(await currentAuthUserId()).toBeNull();
  });
});
