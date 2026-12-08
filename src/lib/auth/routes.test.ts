import { describe, expect, it } from 'vitest';
import { isProtectedPath, loginRedirect, postLoginPath, redirectForLoggedIn, safeNext } from './routes';

describe('isProtectedPath', () => {
  it('rotas do app, onboarding e escala exigem sessão', () => {
    for (const p of [
      '/calendario',
      '/gerente/pedidos',
      '/escala',
      '/escala/nova',
      '/escala/adicionar',
      '/onboarding',
      '/mais',
    ]) {
      expect(isProtectedPath(p)).toBe(true);
    }
  });
  it('landing, login, callback e prefixos parecidos ficam livres', () => {
    for (const p of [
      '/',
      '/login',
      '/auth/callback',
      '/privacy-policy',
      '/terms-of-service',
      '/calendariox',
      '/manifest.webmanifest',
    ]) {
      expect(isProtectedPath(p)).toBe(false);
    }
  });
});

describe('redirectForLoggedIn', () => {
  it('raiz e login mandam quem já tem sessão para o calendário', () => {
    expect(redirectForLoggedIn('/')).toBe('/calendario');
    expect(redirectForLoggedIn('/login')).toBe('/calendario');
  });
  it('outras rotas seguem normal', () => {
    for (const p of ['/calendario', '/privacy-policy', '/pedidos', '/loginx']) {
      expect(redirectForLoggedIn(p)).toBeNull();
    }
  });
});

describe('safeNext', () => {
  it('aceita caminhos internos', () => {
    expect(safeNext('/pedidos?tab=trocas')).toBe('/pedidos?tab=trocas');
  });
  it('recusa vazio, URL absoluta, //host, barra invertida, login e auth', () => {
    for (const n of [null, undefined, '', 'https://mal.com', '//mal.com', '/\\mal.com', '/login', '/auth/callback']) {
      expect(safeNext(n)).toBe('/calendario');
    }
  });
});

describe('postLoginPath', () => {
  it('primeiro acesso vai para o onboarding, mesmo com next', () => {
    expect(postLoginPath(false, '/pedidos')).toBe('/onboarding');
    expect(postLoginPath(false, '//mal.com/onboarding')).toBe('/onboarding');
    expect(postLoginPath(false, '/onboardingx')).toBe('/onboarding');
  });
  it('primeiro acesso pelo link de convite mantém o código (G-08)', () => {
    expect(postLoginPath(false, '/onboarding?code=UTI-4821')).toBe('/onboarding?code=UTI-4821');
  });
  it('quem já fez o onboarding vai para o next seguro ou calendário', () => {
    expect(postLoginPath(true, '/pedidos')).toBe('/pedidos');
    expect(postLoginPath(true, '//mal.com')).toBe('/calendario');
    expect(postLoginPath(true)).toBe('/calendario');
  });
});

describe('loginRedirect', () => {
  it('lembra a página pedida', () => {
    expect(loginRedirect('/pedidos', '?tab=trocas')).toBe('/login?next=%2Fpedidos%3Ftab%3Dtrocas');
  });
  it('raiz e calendário não precisam de next', () => {
    expect(loginRedirect('/')).toBe('/login');
    expect(loginRedirect('/calendario')).toBe('/login');
  });
});
