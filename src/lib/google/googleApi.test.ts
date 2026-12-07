import { describe, expect, it } from 'vitest';
import {
  createCalendar,
  deleteCalendar,
  deleteEvent,
  GoogleApiError,
  GoogleRevokedError,
  insertEvent,
  listPrimaryEvents,
  refreshAccessToken,
  revokeToken,
  SCOPE_EXPORT,
  SCOPE_IMPORT,
  updateEvent,
} from '../../../supabase/functions/_shared/googleApi';
import { buildEvent } from '../../../supabase/functions/_shared/googleExport';
import { createFakeGoogle, shiftRow } from '../../test/fakeGoogle';

const body = buildEvent(shiftRow(0));
const creds = { clientId: 'id', clientSecret: 'secret', refreshToken: 'rt' };

describe('refreshAccessToken', () => {
  it('troca o refresh token e devolve os escopos concedidos', async () => {
    const g = createFakeGoogle({ scopes: [SCOPE_EXPORT] });
    const r = await refreshAccessToken({ fetch: g.fetch, ...creds });
    expect(r).toEqual({ accessToken: 'at', scopes: [SCOPE_EXPORT] });
    expect(g.calls[0].url).toBe('https://oauth2.googleapis.com/token');
  });
  it('invalid_grant vira GoogleRevokedError; outro erro vira GoogleApiError', async () => {
    const revoked = createFakeGoogle({ revoked: true });
    await expect(refreshAccessToken({ fetch: revoked.fetch, ...creds })).rejects.toBeInstanceOf(GoogleRevokedError);
    const down = async () => new Response('x', { status: 503 });
    await expect(refreshAccessToken({ fetch: down, ...creds })).rejects.toMatchObject({
      status: 503,
      reason: 'unknown',
    });
  });
});

describe('agenda Plantões', () => {
  it('cria e apaga; apagar uma agenda que já não existe não é erro', async () => {
    const g = createFakeGoogle();
    const id = await createCalendar(g.fetch, 'at', 'America/Sao_Paulo');
    expect(g.calls[0].body).toMatchObject({ summary: 'Plantões', timeZone: 'America/Sao_Paulo' });
    await deleteCalendar(g.fetch, 'at', id);
    await deleteCalendar(g.fetch, 'at', id);
    expect(g.calendars.size).toBe(0);
  });
  it('apagar com erro de verdade propaga', async () => {
    const forbidden = async () =>
      new Response(JSON.stringify({ error: { status: 'PERMISSION_DENIED' } }), { status: 403 });
    await expect(deleteCalendar(forbidden, 'at', 'c')).rejects.toMatchObject({
      status: 403,
      reason: 'PERMISSION_DENIED',
    });
  });
  it('revogar o token nunca lança', async () => {
    await expect(revokeToken(async () => Promise.reject(new Error('sem rede')), 't')).resolves.toBeUndefined();
    const g = createFakeGoogle();
    await revokeToken(g.fetch, 't');
    expect(g.calls[0].url).toBe('https://oauth2.googleapis.com/revoke');
  });
});

describe('eventos', () => {
  const setup = async () => {
    const g = createFakeGoogle();
    const calendarId = await createCalendar(g.fetch, 'at', 'America/Sao_Paulo');
    return { g, args: { fetch: g.fetch, token: 'at', calendarId, body } };
  };
  it('insere; inserir de novo (409) atualiza em vez de duplicar', async () => {
    const { g, args } = await setup();
    await insertEvent(args);
    await insertEvent({ ...args, body: { ...body, summary: 'Outro' } });
    const events = [...g.calendars.values()][0];
    expect(events.size).toBe(1);
    expect(events.get(body.id)?.summary).toBe('Outro');
  });
  it('atualizar um evento que não existe mais (apagado à mão) cria de novo', async () => {
    const { g, args } = await setup();
    await updateEvent(args);
    expect([...g.calendars.values()][0].has(body.id)).toBe(true);
  });
  it('inserir em agenda inexistente dá 404; excluir evento já excluído é aceito', async () => {
    const { g, args } = await setup();
    await expect(insertEvent({ ...args, calendarId: 'nao-existe' })).rejects.toMatchObject({ status: 404 });
    await insertEvent(args);
    await deleteEvent({ ...args, eventId: body.id });
    await deleteEvent({ ...args, eventId: body.id });
    expect([...g.calendars.values()][0].size).toBe(0);
  });
  it('erro de verdade na exclusão propaga', async () => {
    const failing = async () => new Response('{}', { status: 500 });
    await expect(deleteEvent({ fetch: failing, token: 't', calendarId: 'c', eventId: 'e' })).rejects.toBeInstanceOf(
      GoogleApiError,
    );
  });
});

describe('listPrimaryEvents', () => {
  const win = { from: new Date('2026-11-01T00:00:00Z'), to: new Date('2027-04-01T00:00:00Z') };
  it('junta as páginas e pede só os campos necessários, da agenda principal', async () => {
    const g = createFakeGoogle({ primaryPages: [[{ id: 'a' }], [{ id: 'b' }]] });
    const r = await listPrimaryEvents({ fetch: g.fetch, token: 'at', ...win });
    expect(r.items.map((i) => i.id)).toEqual(['a', 'b']);
    expect(r.complete).toBe(true);
    expect(g.calls.every((c) => c.url.includes('/calendars/primary/events'))).toBe(true);
  });
  it('listagem longa demais volta incompleta', async () => {
    const pages = Array.from({ length: 12 }, (_, i) => [{ id: `e${i}` }]);
    const g = createFakeGoogle({ primaryPages: pages });
    const r = await listPrimaryEvents({ fetch: g.fetch, token: 'at', ...win });
    expect(r.complete).toBe(false);
    expect(r.items).toHaveLength(10);
  });
  it('escopos: constantes exatas', () => {
    expect(SCOPE_EXPORT).toBe('https://www.googleapis.com/auth/calendar.app.created');
    expect(SCOPE_IMPORT).toBe('https://www.googleapis.com/auth/calendar.events.readonly');
  });
});
