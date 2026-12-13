import { describe, expect, it } from 'vitest';
import { installOffer, isPromptDismissed, pickAppPrompt, PROMPT_KEYS, rememberPromptDismissed } from './install';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Safari/604.1';
const env = { userAgent: ANDROID, standalone: false, hasPrompt: false, installed: false };

describe('installOffer', () => {
  it('oferece o pedido nativo quando o navegador o entregou', () => {
    expect(installOffer({ ...env, hasPrompt: true })).toBe('prompt');
  });
  it('no iPhone sem pedido nativo mostra a instrução do Compartilhar', () => {
    expect(installOffer({ ...env, userAgent: IPHONE })).toBe('ios');
  });
  it('não oferece nada quando já está instalado ou aberto pela Tela de Início', () => {
    expect(installOffer({ ...env, hasPrompt: true, standalone: true })).toBe('none');
    expect(installOffer({ ...env, userAgent: IPHONE, installed: true })).toBe('none');
  });
  it('sem pedido nativo fora do iPhone não oferece', () => {
    expect(installOffer(env)).toBe('none');
  });
});

describe('dispensa dos avisos', () => {
  it('lembra a escolha por aviso', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) };
    expect(isPromptDismissed(storage, 'install')).toBe(false);
    rememberPromptDismissed(storage, 'install', new Date('2026-12-08T12:00:00Z'));
    expect(isPromptDismissed(storage, 'install')).toBe(true);
    expect(isPromptDismissed(storage, 'push')).toBe(false);
    expect(data.get(PROMPT_KEYS.install)).toBe('2026-12-08T12:00:00.000Z');
  });
  it('sem armazenamento, ou com erro, não quebra', () => {
    const broken = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    };
    expect(isPromptDismissed(null, 'push')).toBe(false);
    expect(isPromptDismissed(broken, 'push')).toBe(false);
    expect(() => rememberPromptDismissed(broken, 'push', new Date())).not.toThrow();
    expect(() => rememberPromptDismissed(null, 'push', new Date())).not.toThrow();
  });
});

describe('pickAppPrompt', () => {
  it('instalar vem antes dos avisos', () => {
    expect(pickAppPrompt({ install: 'prompt', installDismissed: false, push: true })).toBe('install');
  });
  it('instalar dispensado dá lugar aos avisos', () => {
    expect(pickAppPrompt({ install: 'ios', installDismissed: true, push: true })).toBe('push');
    expect(pickAppPrompt({ install: 'none', installDismissed: false, push: true })).toBe('push');
  });
  it('nada a oferecer', () => {
    expect(pickAppPrompt({ install: 'none', installDismissed: false, push: false })).toBeNull();
  });
});
