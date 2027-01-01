import { describe, expect, it } from 'vitest';
import { connectMethod, googleIdentity } from './identities';

describe('connectMethod', () => {
  it('conta só de e-mail liga o Google à conta atual, sem login_hint', () => {
    expect(connectMethod([{ provider: 'email' }], 'ana@example.com')).toEqual({ kind: 'link', loginHint: null });
    expect(connectMethod(undefined)).toEqual({ kind: 'link', loginHint: null });
  });
  it('com Google usa o OAuth de sempre, apontando para o e-mail do Google', () => {
    const identities = [{ provider: 'email' }, { provider: 'google', identity_data: { email: 'ana@gmail.example' } }];
    expect(connectMethod(identities, 'ana@example.com')).toEqual({ kind: 'oauth', loginHint: 'ana@gmail.example' });
  });
  it('sem e-mail na identidade cai no e-mail do perfil', () => {
    expect(connectMethod([{ provider: 'google' }], 'ana@example.com').loginHint).toBe('ana@example.com');
    expect(connectMethod([{ provider: 'google' }]).loginHint).toBeNull();
  });
  it('acha a identidade do Google', () => {
    expect(googleIdentity([{ provider: 'email' }])).toBeUndefined();
  });
});
