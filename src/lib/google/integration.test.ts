import { describe, expect, it } from 'vitest';
import * as shared from '../../../supabase/functions/_shared/googleApi';
import { connectErrorResult, decideConnect } from './connectReturn';
import {
  connectOAuthOptions,
  googleReturnMessage,
  googleState,
  lastSyncLabel,
  scopeGranted,
  SCOPE_IMPORT,
  type GoogleIntegrationRow,
} from './integration';

const row = (over: Partial<GoogleIntegrationRow> = {}): GoogleIntegrationRow => ({
  status: 'connected',
  granted_scopes: [],
  last_sync_at: null,
  last_error: null,
  ...over,
});

describe('escopos', () => {
  it('o cliente pede exatamente o escopo (só leitura) que o servidor usa', () => {
    expect(SCOPE_IMPORT).toBe(shared.SCOPE_IMPORT);
    expect(SCOPE_IMPORT).toBe('https://www.googleapis.com/auth/calendar.events.readonly');
  });
});

describe('connectOAuthOptions', () => {
  it('pede só o escopo de leitura, refresh token (offline + consent) e volta marcando "conectar"', () => {
    const o = connectOAuthOptions({ origin: 'https://app.test', email: 'ana@x.test' });
    expect(o.provider).toBe('google');
    expect(o.options.scopes).toBe(SCOPE_IMPORT);
    expect(o.options.scopes).not.toContain('app.created');
    expect(o.options.queryParams).toMatchObject({
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      login_hint: 'ana@x.test',
    });
    const url = new URL(o.options.redirectTo);
    expect(url.pathname).toBe('/auth/callback');
    expect(url.searchParams.get('connect')).toBe('google_calendar');
    expect(url.searchParams.get('next')).toBe('/notificacoes/preferencias');
  });
  it('sem e-mail não manda login_hint', () => {
    expect(connectOAuthOptions({ origin: 'https://app.test' }).options.queryParams).not.toHaveProperty('login_hint');
  });
});

describe('googleState', () => {
  it('desligado, ligado, revogado (aviso) e erro de permissão', () => {
    expect(googleState(null)).toBe('off');
    expect(googleState(row())).toBe('on');
    expect(googleState(row({ status: 'disconnected' }))).toBe('off');
    expect(googleState(row({ status: 'disconnected', last_error: 'O acesso foi revogado.' }))).toBe('revoked');
    expect(googleState(row({ status: 'error' }))).toBe('error');
  });
  it('escopo concedido: vazio (ainda não sincronizou) não bloqueia; depois vale o que o Google concedeu', () => {
    expect(scopeGranted(row(), SCOPE_IMPORT)).toBe(true);
    expect(scopeGranted(row({ granted_scopes: ['openid'] }), SCOPE_IMPORT)).toBe(false);
    expect(scopeGranted(row({ granted_scopes: [SCOPE_IMPORT] }), SCOPE_IMPORT)).toBe(true);
  });
});

describe('textos', () => {
  const now = new Date('2026-12-08T12:00:00Z');
  it('lastSyncLabel', () => {
    expect(lastSyncLabel(null, now)).toBe('Ainda não sincronizou');
    expect(lastSyncLabel('2026-12-08T11:59:30Z', now)).toBe('Sincronizado agora há pouco');
    expect(lastSyncLabel('2026-12-08T11:30:00Z', now)).toBe('Sincronizado há 30 minutos');
  });
  it('googleReturnMessage', () => {
    expect(googleReturnMessage('conectado')?.kind).toBe('ok');
    expect(googleReturnMessage('sem-token')?.kind).toBe('error');
    expect(googleReturnMessage('erro')?.kind).toBe('error');
    expect(googleReturnMessage('em-uso')?.text).toMatch(/outra conta do Meu Plantão/);
    expect(googleReturnMessage('negado')?.text).toMatch(/não autorizou/);
    expect(googleReturnMessage('erro-google')?.kind).toBe('error');
    expect(googleReturnMessage('x')).toBeNull();
    expect(googleReturnMessage(null)).toBeNull();
  });
});

describe('decideConnect', () => {
  it('só guarda o token se a sessão é da mesma pessoa e o Google mandou o refresh token', () => {
    expect(decideConnect({ previousUserId: 'u1', userId: 'u1', refreshToken: 'rt' })).toBe('save');
    expect(decideConnect({ previousUserId: 'u1', userId: 'u1', refreshToken: null })).toBe('no-token');
    expect(decideConnect({ previousUserId: 'u1', userId: 'u2', refreshToken: 'rt' })).toBe('other-account');
    expect(decideConnect({ previousUserId: null, userId: 'u2', refreshToken: 'rt' })).toBe('other-account');
  });
});

describe('connectErrorResult', () => {
  const of = (query: string) => connectErrorResult(new URLSearchParams(query));
  it('diz por que a volta veio sem code', () => {
    expect(of('error=server_error&error_code=identity_already_exists')).toBe('em-uso');
    expect(of('error=access_denied')).toBe('negado');
    expect(of('')).toBe('erro-google');
  });
});
