import { afterEach, describe, expect, it, vi } from 'vitest';
import { supabaseEnv } from './env';

afterEach(() => vi.unstubAllEnvs());

describe('supabaseEnv', () => {
  it('usa a chave publicável', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_x');
    expect(supabaseEnv()).toEqual({ url: 'https://abc.supabase.co', key: 'sb_publishable_x' });
  });
  it('aceita a anon key antiga como alternativa', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
    expect(supabaseEnv().key).toBe('anon');
  });
  it('explica o que falta quando não há configuração', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '');
    expect(() => supabaseEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });
});
