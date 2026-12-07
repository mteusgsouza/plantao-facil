import { describe, expect, it } from 'vitest';
import { SCOPE_EXPORT, SCOPE_IMPORT } from '../../../supabase/functions/_shared/googleApi';
import { eventIdFor } from '../../../supabase/functions/_shared/googleExport';
import {
  describeError,
  disconnectUser,
  messageFor,
  MSG_REVOKED,
  syncUser,
  type SyncDeps,
} from '../../../supabase/functions/_shared/googleSync';
import { GoogleApiError } from '../../../supabase/functions/_shared/googleApi';
import { createFakeGoogle, createFakeStore, NOW, shiftRow, type FakeGoogleOptions } from '../../test/fakeGoogle';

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

describe('exportação', () => {
  it('primeira vez: cria a agenda Plantões, os eventos e os vínculos', async () => {
    const t = setup({ store: { shifts: [shiftRow(0), shiftRow(1, { period: 'night', is_extra: true })] } });
    const r = await t.run();
    expect(r).toMatchObject({ status: 'ok', created: 2, updated: 0, removed: 0, error: null });
    expect(t.data.integration?.calendarId).toBe('cal-1');
    const events = [...t.google.calendars.get('cal-1')!.values()];
    expect(events.map((e) => e.summary).sort()).toEqual(['Plantão diurno · UTI', 'Plantão extra noturno · UTI']);
    expect([...t.data.links.keys()].sort()).toEqual(['sh_0', 'sh_1']);
    expect(t.data.results.at(-1)).toMatchObject({
      lastError: null,
      status: 'connected',
      grantedScopes: [SCOPE_EXPORT, SCOPE_IMPORT],
    });
  });

  it('é idempotente: rodar de novo não chama o Google para escrever', async () => {
    const t = setup({ store: { shifts: [shiftRow(0), shiftRow(1)] } });
    await t.run();
    t.google.calls.length = 0;
    const r = await t.run();
    expect(r).toMatchObject({ created: 0, updated: 0, removed: 0 });
    expect(t.writes()).toEqual([]);
  });

  it('plantão que saiu da lista é excluído do Google; lembrete mudado atualiza o evento', async () => {
    const t = setup({ store: { shifts: [shiftRow(0), shiftRow(1), shiftRow(2)] } });
    await t.run();
    t.data.shifts = [shiftRow(0), shiftRow(2, { remind_at: null })];
    const r = await t.run();
    expect(r).toMatchObject({ created: 0, updated: 1, removed: 1 });
    const events = t.google.calendars.get('cal-1')!;
    expect(events.has(eventIdFor('sh_1'))).toBe(false);
    expect((events.get(eventIdFor('sh_2'))?.reminders as { overrides: unknown[] }).overrides).toEqual([]);
    expect(t.data.links.has('sh_1')).toBe(false);
  });

  it('exportação desligada: tira os plantões do Google e não cria agenda nenhuma', async () => {
    const off = setup({ store: { integration: { exportEnabled: false }, shifts: [shiftRow(0)] } });
    expect(await off.run()).toMatchObject({ created: 0 });
    expect(off.google.calendars.size).toBe(0);

    const t = setup({ store: { shifts: [shiftRow(0), shiftRow(1)] } });
    await t.run();
    t.data.integration!.exportEnabled = false;
    expect(await t.run()).toMatchObject({ removed: 2 });
    expect(t.google.calendars.get('cal-1')!.size).toBe(0);
  });

  it('a pessoa apagou a agenda Plantões no Google: recria uma vez e reenvia', async () => {
    const t = setup({ store: { shifts: [shiftRow(0), shiftRow(1)] } });
    await t.run();
    t.google.calendars.clear();
    t.data.shifts = [shiftRow(0), shiftRow(1, { remind_at: null })];
    const r = await t.run();
    expect(r.error).toBeNull();
    expect(t.data.integration?.calendarId).toBe('cal-2');
    expect(t.google.calendars.get('cal-2')!.size).toBe(2);
  });

  it('muitos plantões: faz no máximo 200 por rodada e pede nova rodada', async () => {
    const shifts = Array.from({ length: 205 }, (_, i) => shiftRow(i, { shift_id: `sh_${i}` }));
    const t = setup({ store: { shifts } });
    const r = await t.run();
    expect(r.created).toBe(200);
    expect(t.data.results.at(-1)?.requeue).toBe(true);
    expect((await t.run()).created).toBe(5);
    expect(t.data.results.at(-1)?.requeue).toBe(false);
  });

  it('nunca toca em outra agenda: só chama a agenda criada e a principal (leitura)', async () => {
    const t = setup({ store: { shifts: [shiftRow(0)] } });
    await t.run();
    const touched = new Set(t.google.calls.map((c) => c.url.match(/calendars\/([^/]+)/)?.[1]).filter(Boolean));
    expect([...touched].sort()).toEqual(['cal-1', 'primary']);
    expect(t.google.calls.filter((c) => c.url.includes('/primary/')).every((c) => c.method === 'GET')).toBe(true);
  });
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

  it('importação desligada não lê a agenda principal', async () => {
    const t = setup({ store: { integration: { importEnabled: false } }, google: { primaryPages: [[meeting('a')]] } });
    await t.run();
    expect(t.google.calls.some((c) => c.url.includes('/primary/'))).toBe(false);
    expect(t.data.imported.size).toBe(0);
  });
});

describe('falhas e permissões', () => {
  it('acesso revogado no Google: limpa token e importados e avisa, sem quebrar', async () => {
    const t = setup({ google: { revoked: true }, store: { shifts: [shiftRow(0)] } });
    const r = await t.run();
    expect(r).toMatchObject({ status: 'revoked', error: MSG_REVOKED });
    expect(t.data.purges).toEqual([{ forget: false, reason: MSG_REVOKED }]);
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

  it('só uma permissão concedida: faz o que pode e explica o que faltou', async () => {
    const onlyImport = setup({
      google: { scopes: [SCOPE_IMPORT], primaryPages: [[meeting('a')]] },
      store: { shifts: [shiftRow(0)] },
    });
    const r = await onlyImport.run();
    expect(r.imported).toBe(1);
    expect(r.error).toMatch(/criar a agenda Plantões/);
    expect(onlyImport.google.calendars.size).toBe(0);

    const onlyExport = setup({ google: { scopes: [SCOPE_EXPORT] }, store: { shifts: [shiftRow(0)] } });
    const r2 = await onlyExport.run();
    expect(r2.created).toBe(1);
    expect(r2.error).toMatch(/ler seus eventos/);
    expect(onlyExport.data.results.at(-1)?.status).toBe('connected');
  });

  it('nenhuma permissão de agenda: status error', async () => {
    const t = setup({ google: { scopes: ['openid'] } });
    const r = await t.run();
    expect(r.error).toMatch(/não concedeu nenhuma permissão/);
    expect(t.data.results.at(-1)).toMatchObject({ status: 'error', grantedScopes: [] });
  });

  it('erro passageiro no Google: guarda aviso curto, o outro lado continua e nada vaza', async () => {
    const t = setup({
      google: { eventsStatus: 500, primaryPages: [[meeting('a')]] },
      store: { shifts: [shiftRow(0)] },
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
    const t = setup({ store: { shifts: [shiftRow(0)] } });
    t.data.locked = true;
    expect((await t.run()).status).toBe('busy');
    expect(t.google.calls).toEqual([]);
  });

  it('solta a trava no fim, inclusive quando a rodada falha', async () => {
    const t = setup({ store: { shifts: [shiftRow(0)] } });
    await t.run();
    expect(t.data.locks).toBe(1);
    expect(t.data.locked).toBe(false);

    const failing = setup();
    failing.store.getRefreshToken = async () => Promise.reject(new Error('banco fora'));
    await expect(failing.run()).rejects.toThrow('banco fora');
    expect(failing.data.locked).toBe(false);
  });

  it('duas rodadas ao mesmo tempo: só uma escreve no Google', async () => {
    const t = setup({ store: { shifts: [shiftRow(0), shiftRow(2)] } });
    const [a, b] = await Promise.all([t.run(), t.run()]);
    expect([a.status, b.status].sort()).toEqual(['busy', 'ok']);
    expect(t.google.calendars.size).toBe(1);
  });

  it('registra status e motivo do Google, sem dado pessoal', async () => {
    const logs: string[] = [];
    const t = setup({
      google: { eventsStatus: 403, eventsReason: 'rateLimitExceeded', primaryPages: [[meeting('a')]] },
      store: { shifts: [shiftRow(0)] },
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
  const deps = (t: ReturnType<typeof setup>, del: boolean) => ({
    store: t.store,
    fetch: t.google.fetch,
    clientId: 'id',
    clientSecret: 's',
    deleteCalendar: del,
  });

  it('apagando a agenda: remove no Google, revoga o token e limpa tudo', async () => {
    const t = setup({ store: { shifts: [shiftRow(0)] }, google: { primaryPages: [[meeting('a')]] } });
    await t.run();
    const r = await disconnectUser('u1', deps(t, true));
    expect(r.calendarDeleted).toBe(true);
    expect(t.google.calendars.size).toBe(0);
    expect(t.google.calls.some((c) => c.url.endsWith('/revoke'))).toBe(true);
    expect(t.data.purges).toEqual([{ forget: true, reason: null }]);
    expect(t.data.imported.size).toBe(0);
  });

  it('mantendo a agenda: revoga e limpa, mas a agenda e os vínculos ficam', async () => {
    const t = setup({ store: { shifts: [shiftRow(0)] } });
    await t.run();
    const r = await disconnectUser('u1', deps(t, false));
    expect(r.calendarDeleted).toBe(false);
    expect(t.google.calendars.size).toBe(1);
    expect(t.data.purges).toEqual([{ forget: false, reason: null }]);
  });

  it('Google fora do ar ou acesso já revogado: a limpeza local acontece mesmo assim', async () => {
    const t = setup({ store: { shifts: [shiftRow(0)] } });
    await t.run();
    t.google.state.revoked = true;
    const r = await disconnectUser('u1', deps(t, true));
    expect(r.calendarDeleted).toBe(false);
    expect(t.data.purges).toEqual([{ forget: false, reason: null }]);
  });

  it('sem integração: só garante a limpeza', async () => {
    const t = setup({ store: { integration: null, token: null } });
    await disconnectUser('u1', deps(t, true));
    expect(t.data.purges).toHaveLength(1);
    expect(t.google.calls).toEqual([]);
  });
});
