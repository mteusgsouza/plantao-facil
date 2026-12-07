import { describe, expect, it } from 'vitest';
import { SCOPE_IMPORT } from '../../../supabase/functions/_shared/googleApi';
import {
  describeError,
  disconnectUser,
  messageFor,
  MSG_REVOKED,
  syncUser,
  type SyncDeps,
} from '../../../supabase/functions/_shared/googleSync';
import { GoogleApiError } from '../../../supabase/functions/_shared/googleApi';
import { createFakeGoogle, createFakeStore, NOW, type FakeGoogleOptions } from '../../test/fakeGoogle';

function setup(
  opts: { google?: FakeGoogleOptions; store?: Parameters<typeof createFakeStore>[0]; deps?: Partial<SyncDeps> } = {},
) {
  const google = createFakeGoogle(opts.google);
  const fake = createFakeStore(opts.store);
  const deps: SyncDeps = {
    store: fake.store,
    fetch: google.fetch,
    clientId: 'id',
    clientSecret: 's',
    now: NOW,
    ...opts.deps,
  };
  const run = () => syncUser('u1', deps);
  const writes = () =>
    google.calls.filter((c) => ['POST', 'PUT', 'DELETE'].includes(c.method) && !c.url.includes('oauth2'));
  return { google, ...fake, deps, run, writes };
}

const meeting = (id: string, over = {}) => ({
  id,
  summary: `Reunião ${id}`,
  start: { dateTime: '2026-12-10T13:00:00Z' },
  end: { dateTime: '2026-12-10T14:00:00Z' },
  updated: '2026-12-01T00:00:00Z',
  ...over,
});

describe('importação', () => {
  it('traz eventos novos; igual não duplica; mudado atualiza; sumido do Google é removido', async () => {
    const t = setup({ google: { primaryPages: [[meeting('a'), meeting('b')]] } });
    expect(await t.run()).toMatchObject({ imported: 2, importRemoved: 0 });
    expect([...t.data.imported.keys()].sort()).toEqual(['a', 'b']);

    expect(await t.run()).toMatchObject({ imported: 0 });
    t.google.primaryPages.current = [[meeting('a', { summary: 'Reunião A2' })]];
    expect(await t.run()).toMatchObject({ imported: 1, importRemoved: 1 });
    expect([...t.data.imported.values()].map((e) => e.title)).toEqual(['Reunião A2']);
  });

  it('cancelado é ignorado; listagem incompleta não apaga nada', async () => {
    const t = setup({ google: { primaryPages: [[meeting('a'), meeting('x', { status: 'cancelled' })]] } });
    await t.run();
    expect([...t.data.imported.keys()]).toEqual(['a']);
    const pages = Array.from({ length: 11 }, (_, i) => [meeting(`p${i}`)]);
    t.google.primaryPages.current = pages;
    const r = await t.run();
    expect(r.importRemoved).toBe(0);
    expect(t.data.imported.has('a')).toBe(true);
  });

  it('só lê: nenhuma chamada de escrita ao Google e só a agenda principal', async () => {
    const t = setup({ google: { primaryPages: [[meeting('a')]] } });
    await t.run();
    expect(t.writes()).toEqual([]);
    const touched = new Set(t.google.calls.map((c) => c.url.match(/calendars\/([^/]+)/)?.[1]).filter(Boolean));
    expect([...touched]).toEqual(['primary']);
    expect(t.data.results.at(-1)).toMatchObject({
      grantedScopes: [SCOPE_IMPORT],
      status: 'connected',
      lastError: null,
    });
  });
});

describe('falhas e permissões', () => {
  it('acesso revogado no Google: limpa token e importados e avisa, sem quebrar', async () => {
    const t = setup({ google: { revoked: true } });
    const r = await t.run();
    expect(r).toMatchObject({ status: 'revoked', error: MSG_REVOKED });
    expect(t.data.purges).toEqual([{ reason: MSG_REVOKED }]);
    expect(t.writes()).toEqual([]);
  });

  it('sem refresh token guardado: trata como desconectada', async () => {
    const t = setup({ store: { token: null } });
    expect((await t.run()).status).toBe('revoked');
    expect(t.data.purges).toHaveLength(1);
  });

  it('não conectado ou sem linha: não faz nada', async () => {
    expect((await setup({ store: { integration: null } }).run()).status).toBe('skipped');
    expect((await setup({ store: { integration: { status: 'disconnected' } } }).run()).status).toBe('skipped');
  });

  it('sincronização pedida de novo em seguida é ignorada', async () => {
    const t = setup({
      store: { integration: { lastSyncAt: new Date(NOW.getTime() - 5_000).toISOString() } },
      deps: { minIntervalMs: 10_000 },
    });
    expect((await t.run()).status).toBe('recent');
    expect(t.google.calls).toEqual([]);
  });

  it('sem a permissão de ler eventos: explica o que faltou e marca erro', async () => {
    const t = setup({ google: { scopes: ['https://www.googleapis.com/auth/calendar.app.created'] } });
    const r = await t.run();
    expect(r.error).toMatch(/ler seus eventos/);
    expect(t.google.calls.some((c) => c.url.includes('/primary/'))).toBe(false);
    expect(t.data.results.at(-1)).toMatchObject({ status: 'error', grantedScopes: [] });
  });

  it('erro passageiro no Google: guarda aviso curto e nada vaza', async () => {
    const t = setup({
      google: { eventsStatus: 500, primaryPages: [[meeting('a')]] },
    });
    const r = await t.run();
    expect(r.error).toBe('Não foi possível sincronizar agora. Vamos tentar de novo.');
    expect(r.error!.length).toBeLessThanOrEqual(200);
    expect(t.data.results.at(-1)?.status).toBe('connected');
  });

  it('API do Google Agenda desligada no projeto tem aviso próprio', () => {
    expect(messageFor(new GoogleApiError(403, 'accessNotConfigured'))).toMatch(/não está ativada/);
    expect(messageFor(new Error('x'))).toMatch(/tentar de novo/);
  });

  it('falha ao renovar o token (não revogado) guarda o aviso sem desconectar', async () => {
    const t = setup({ deps: { fetch: async () => new Response('{}', { status: 503 }) } });
    const r = await t.run();
    expect(r.status).toBe('ok');
    expect(r.error).toMatch(/tentar de novo/);
    expect(t.data.purges).toEqual([]);
  });
});

describe('trava por usuário e log', () => {
  it('outra rodada já sincroniza a pessoa: devolve busy sem chamar o Google', async () => {
    const t = setup();
    t.data.locked = true;
    expect((await t.run()).status).toBe('busy');
    expect(t.google.calls).toEqual([]);
  });

  it('solta a trava no fim, inclusive quando a rodada falha', async () => {
    const t = setup();
    await t.run();
    expect(t.data.locks).toBe(1);
    expect(t.data.locked).toBe(false);

    const failing = setup();
    failing.store.getRefreshToken = async () => Promise.reject(new Error('banco fora'));
    await expect(failing.run()).rejects.toThrow('banco fora');
    expect(failing.data.locked).toBe(false);
  });

  it('duas rodadas ao mesmo tempo: só uma lê do Google', async () => {
    const t = setup({ google: { primaryPages: [[meeting('a')]] } });
    const [a, b] = await Promise.all([t.run(), t.run()]);
    expect([a.status, b.status].sort()).toEqual(['busy', 'ok']);
    expect(t.google.calls.filter((c) => c.url.includes('/primary/'))).toHaveLength(1);
  });

  it('registra status e motivo do Google, sem dado pessoal', async () => {
    const logs: string[] = [];
    const t = setup({
      google: { eventsStatus: 403, eventsReason: 'rateLimitExceeded', primaryPages: [[meeting('a')]] },
      deps: { log: (m) => logs.push(m) },
    });
    await t.run();
    expect(logs).toContain('google-sync import: google 403 rateLimitExceeded');
    expect(logs.every((m) => /^google-sync \w+: google \d+ \w+$/.test(m))).toBe(true);
    expect(describeError(new TypeError('x'))).toBe('TypeError');
    expect(describeError('?')).toBe('unknown');
  });
});

describe('disconnectUser', () => {
  const deps = (t: ReturnType<typeof setup>) => ({ store: t.store, fetch: t.google.fetch });

  it('revoga o token e limpa tudo, sem escrever nem apagar nada na agenda do Google', async () => {
    const t = setup({ google: { primaryPages: [[meeting('a')]] } });
    await t.run();
    t.google.calls.length = 0;
    expect(await disconnectUser('u1', deps(t))).toEqual({ disconnected: true });
    expect(t.google.calls.map((c) => c.url)).toEqual(['https://oauth2.googleapis.com/revoke']);
    expect(t.data.purges).toEqual([{ reason: null }]);
    expect(t.data.imported.size).toBe(0);
  });

  it('Google fora do ar: a limpeza local acontece mesmo assim', async () => {
    const t = setup();
    const failing = async () => Promise.reject(new Error('sem rede'));
    await disconnectUser('u1', { store: t.store, fetch: failing });
    expect(t.data.purges).toEqual([{ reason: null }]);
  });

  it('sem integração: só garante a limpeza', async () => {
    const t = setup({ store: { integration: null, token: null } });
    await disconnectUser('u1', deps(t));
    expect(t.data.purges).toHaveLength(1);
    expect(t.google.calls).toEqual([]);
  });
});
