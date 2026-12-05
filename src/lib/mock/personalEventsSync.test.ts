import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import * as api from '../agenda/api';
import type { MockState } from '../types';
import { createPersonalEventsSync } from './personalEventsSync';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
vi.mock('../agenda/api');
const mocked = vi.mocked(api);

const ME = 'auth-me';
const session = { authUserId: ME, snapshot: { personalEvents: [] } } as never;
const input = { title: 'Consulta', startsAt: '2026-12-10T13:00:00.000Z', endsAt: '2026-12-10T14:00:00.000Z' };

function setup(owner: string | null = ME) {
  let state = { personalEvents: [] } as unknown as MockState;
  const refresh = vi.fn(async () => {});
  const sync = createPersonalEventsSync({
    getState: () => state,
    getOwner: () => owner,
    getSession: () => (owner ? session : null),
    update: (fn) => void (state = fn(state)),
    refresh,
  });
  return { sync, refresh, events: () => state.personalEvents };
}

beforeEach(() => vi.resetAllMocks());

describe('createPersonalEventsSync', () => {
  it('sem sessão guarda só local, com id pe_ e sem chamar o banco', () => {
    const { sync, events } = setup(null);
    const id = sync.addPersonalEvent(input, () => 'pe_local');
    expect(id).toBe('pe_local');
    expect(events()[0]).toMatchObject({ id: 'pe_local', userId: 'u1' });
    expect(events()[0].pending).toBeUndefined();
    expect(mocked.insertPersonalEventsRemote).not.toHaveBeenCalled();
  });

  it('com sessão cria pendente com uuid, envia ao banco, tira o pendente e recarrega', async () => {
    mocked.insertPersonalEventsRemote.mockResolvedValue({ ok: true });
    const { sync, events, refresh } = setup();
    const id = sync.addPersonalEvent(input, () => 'pe_local');
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(events()[0].pending).toBe(true);
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(mocked.insertPersonalEventsRemote.mock.calls[0][0][0]).toMatchObject({ id, title: 'Consulta' });
    expect(events()[0]).toMatchObject({ id, pending: undefined });
  });

  it('falha no envio avisa uma vez e mantém o compromisso local e pendente', async () => {
    mocked.insertPersonalEventsRemote.mockResolvedValue({ ok: false, error: 'x' });
    const { sync, events, refresh } = setup();
    sync.addPersonalEvent(input, () => 'pe_local');
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    await sync.flush(session);
    expect(mocked.insertPersonalEventsRemote).toHaveBeenCalledTimes(1);
    expect(events()[0].pending).toBe(true);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('envia na sincronização os antigos pe_ do aparelho; sem sessão ou sem nada a enviar não faz nada', async () => {
    mocked.insertPersonalEventsRemote.mockResolvedValue({ ok: true });
    const { sync, events } = setup(null);
    sync.addPersonalEvent(input, () => 'pe_old');
    await sync.flush(null);
    expect(mocked.insertPersonalEventsRemote).not.toHaveBeenCalled();
    await sync.flush(session);
    expect(mocked.insertPersonalEventsRemote).toHaveBeenCalledTimes(1);
    expect(events()[0].id).not.toBe('pe_old');
    await sync.flush(session);
    expect(mocked.insertPersonalEventsRemote).toHaveBeenCalledTimes(1);
  });

  it('se a conta mudar durante o envio, não mexe no estado', async () => {
    let owner: string | null = ME;
    let state = { personalEvents: [] } as unknown as MockState;
    mocked.insertPersonalEventsRemote.mockImplementation(async () => {
      owner = 'outra';
      return { ok: true };
    });
    const refresh = vi.fn(async () => {});
    const sync = createPersonalEventsSync({
      getState: () => state,
      getOwner: () => owner,
      getSession: () => session,
      update: (fn) => void (state = fn(state)),
      refresh,
    });
    sync.addPersonalEvent(input, () => 'pe_local');
    await vi.waitFor(() => expect(mocked.insertPersonalEventsRemote).toHaveBeenCalled());
    await Promise.resolve();
    expect(refresh).not.toHaveBeenCalled();
    expect(state.personalEvents[0].pending).toBe(true);
  });

  it('remover tira local na hora; id uuid também apaga no banco e recarrega (avisa se falhar)', async () => {
    mocked.deletePersonalEventRemote.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false });
    const { sync, events, refresh } = setup();
    mocked.insertPersonalEventsRemote.mockResolvedValue({ ok: true });
    const id = sync.addPersonalEvent(input, () => 'pe_local');
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    sync.removePersonalEvent(id);
    expect(events()).toHaveLength(0);
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(2));
    expect(mocked.deletePersonalEventRemote).toHaveBeenCalledWith(id);
    sync.removePersonalEvent('11111111-2222-4333-8444-555555555555');
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    sync.removePersonalEvent('pe_local_only');
    expect(mocked.deletePersonalEventRemote).toHaveBeenCalledTimes(2);
  });
});
