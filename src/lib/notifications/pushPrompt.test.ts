import { describe, expect, it } from 'vitest';
import { shouldOfferPush } from './pushPrompt';

const base = { support: 'ready', permission: 'default', subscribed: false, hasKey: true, dismissed: false } as const;

describe('shouldOfferPush', () => {
  it('oferece quando o aparelho pode e a pessoa ainda não escolheu', () => {
    expect(shouldOfferPush(base)).toBe(true);
    expect(shouldOfferPush({ ...base, permission: 'granted' })).toBe(true);
  });
  it('respeita a escolha: dispensado, bloqueado ou já inscrito', () => {
    expect(shouldOfferPush({ ...base, dismissed: true })).toBe(false);
    expect(shouldOfferPush({ ...base, permission: 'denied' })).toBe(false);
    expect(shouldOfferPush({ ...base, subscribed: true })).toBe(false);
  });
  it('não oferece sem suporte ou sem chave', () => {
    expect(shouldOfferPush({ ...base, support: 'needs_install', permission: 'unsupported' })).toBe(false);
    expect(shouldOfferPush({ ...base, support: 'unsupported' })).toBe(false);
    expect(shouldOfferPush({ ...base, hasKey: false })).toBe(false);
  });
});
