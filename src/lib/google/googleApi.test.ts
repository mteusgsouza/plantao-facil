import { describe, expect, it } from 'vitest';
import {
  GoogleRevokedError,
  listPrimaryEvents,
  refreshAccessToken,
  revokeToken,
  SCOPE_IMPORT,
} from '../../../supabase/functions/_shared/googleApi';
import { createFakeGoogle } from '../../test/fakeGoogle';

const creds = { clientId: 'id', clientSecret: 'secret', refreshToken: 'rt' };

describe('refreshAccessToken', () => {
  it('troca o refresh token e devolve os escopos concedidos', async () => {
    const g = createFakeGoogle({ scopes: [SCOPE_IMPORT] });
    const r = await refreshAccessToken({ fetch: g.fetch, ...creds });
    expect(r).toEqual({ accessToken: 'at', scopes: [SCOPE_IMPORT] });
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

describe('revokeToken', () => {
  it('revoga o token e nunca lança', async () => {
    await expect(revokeToken(async () => Promise.reject(new Error('sem rede')), 't')).resolves.toBeUndefined();
    const g = createFakeGoogle();
    await revokeToken(g.fetch, 't');
    expect(g.calls[0].url).toBe('https://oauth2.googleapis.com/revoke');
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
  it('escopo único: só leitura de eventos', () => {
    expect(SCOPE_IMPORT).toBe('https://www.googleapis.com/auth/calendar.events.readonly');
  });
});
