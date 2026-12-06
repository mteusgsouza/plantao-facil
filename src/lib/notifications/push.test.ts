import { describe, expect, it } from 'vitest';
import { isIOS, pushSupport, serializeSubscription, urlBase64ToUint8Array, type PushEnvironment } from './push';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36';
const env = (over: Partial<PushEnvironment> = {}): PushEnvironment => ({
  userAgent: ANDROID,
  standalone: false,
  hasServiceWorker: true,
  hasPushManager: true,
  hasNotification: true,
  ...over,
});

describe('pushSupport', () => {
  it('navegador com tudo: pronto', () => {
    expect(pushSupport(env())).toBe('ready');
  });
  it('iPhone fora da Tela de Início: pede para instalar (mesmo sem PushManager no Safari)', () => {
    expect(pushSupport(env({ userAgent: IPHONE, hasPushManager: false }))).toBe('needs_install');
    expect(pushSupport(env({ userAgent: IPHONE }))).toBe('needs_install');
  });
  it('iPhone com o app na Tela de Início: pronto', () => {
    expect(pushSupport(env({ userAgent: IPHONE, standalone: true }))).toBe('ready');
  });
  it('sem service worker, PushManager ou Notification: sem suporte', () => {
    expect(pushSupport(env({ hasServiceWorker: false }))).toBe('unsupported');
    expect(pushSupport(env({ hasPushManager: false }))).toBe('unsupported');
    expect(pushSupport(env({ hasNotification: false }))).toBe('unsupported');
  });
  it('isIOS reconhece iPhone, iPad e iPod', () => {
    expect(isIOS(IPHONE)).toBe(true);
    expect(isIOS('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe(true);
    expect(isIOS(ANDROID)).toBe(false);
  });
});

describe('urlBase64ToUint8Array', () => {
  it('converte base64 url-safe (com e sem padding)', () => {
    expect(Array.from(urlBase64ToUint8Array('AQID'))).toEqual([1, 2, 3]);
    expect(Array.from(urlBase64ToUint8Array('-_8'))).toEqual([251, 255]);
    expect(Array.from(urlBase64ToUint8Array('AQI'))).toEqual([1, 2]);
  });
});

describe('serializeSubscription', () => {
  const sub = { endpoint: 'https://push.example/abc', keys: { p256dh: 'kkkkkkkkkk', auth: 'aaaaaaaaaa' } };
  it('devolve endpoint e chaves', () => {
    expect(serializeSubscription(sub)).toEqual({ endpoint: sub.endpoint, p256dh: 'kkkkkkkkkk', auth: 'aaaaaaaaaa' });
  });
  it('recusa inscrição incompleta ou sem https', () => {
    expect(serializeSubscription({ ...sub, keys: { p256dh: 'k' } })).toBeNull();
    expect(serializeSubscription({ endpoint: sub.endpoint })).toBeNull();
    expect(serializeSubscription({ ...sub, endpoint: 'http://push.example/abc' })).toBeNull();
    expect(serializeSubscription({})).toBeNull();
  });
});
