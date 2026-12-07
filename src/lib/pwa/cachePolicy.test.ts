import { describe, expect, it } from 'vitest';
// Arquivo de public/ usado pelo service worker (JS puro, CommonJS): o teste garante a regra de cache de A-05.
import policy from '../../../public/cache-policy.js';
import { serviceWorkerUrl } from './serviceWorker';

const ORIGIN = 'https://app.example';
const classify = (url: string, init: { method?: string; mode?: string } = {}) =>
  policy.classify({ url, method: init.method ?? 'GET', mode: init.mode ?? 'cors', origin: ORIGIN });

describe('classify', () => {
  it('assets estáticos com hash, ícones e a página offline vão para o cache', () => {
    expect(classify(`${ORIGIN}/_next/static/chunks/app-1a2b3c.js`)).toBe('static');
    expect(classify(`${ORIGIN}/_next/static/media/font.woff2`)).toBe('static');
    expect(classify(`${ORIGIN}/icon-192.png`)).toBe('static');
    expect(classify(`${ORIGIN}/offline.html`)).toBe('static');
  });

  it('navegação tenta a rede e cai na página offline (HTML nunca é guardado)', () => {
    expect(classify(`${ORIGIN}/calendario`, { mode: 'navigate' })).toBe('navigate');
    expect(classify(`${ORIGIN}/auth/callback?code=x`, { mode: 'navigate' })).toBe('navigate');
  });

  it('dados da pessoa passam direto pela rede: RSC, API, auth, imagens de usuário e outras origens', () => {
    expect(classify(`${ORIGIN}/calendario?_rsc=abc`)).toBe('bypass');
    expect(classify(`${ORIGIN}/api/qualquer`)).toBe('bypass');
    expect(classify(`${ORIGIN}/auth/callback`)).toBe('bypass');
    expect(classify(`${ORIGIN}/_next/data/x/calendario.json`)).toBe('bypass');
    expect(classify('https://projeto.supabase.co/rest/v1/groups')).toBe('bypass');
    expect(classify('https://projeto.supabase.co/_next/static/x.js')).toBe('bypass');
  });

  it('só GET é tratado', () => {
    expect(classify(`${ORIGIN}/_next/static/a.js`, { method: 'POST' })).toBe('bypass');
    expect(classify(`${ORIGIN}/calendario`, { method: 'POST', mode: 'navigate' })).toBe('bypass');
  });
});

describe('isStaleCache', () => {
  it('apaga só caches antigos do próprio app', () => {
    expect(policy.isStaleCache('meu-plantao-static-v0')).toBe(true);
    expect(policy.isStaleCache(policy.STATIC_CACHE)).toBe(false);
    expect(policy.isStaleCache('outro-app-cache')).toBe(false);
  });

  it('a página offline faz parte do precache', () => {
    expect(policy.PRECACHE).toContain(policy.OFFLINE_URL);
  });
});

describe('serviceWorkerUrl', () => {
  it('liga o offline só em produção', () => {
    expect(serviceWorkerUrl(true)).toBe('/sw.js?offline=1');
    expect(serviceWorkerUrl(false)).toBe('/sw.js');
  });
});
