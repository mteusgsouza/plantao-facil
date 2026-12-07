import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { localSupabase } from './localSupabase';

export interface PlaywrightCookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  expires: number;
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'Lax';
}

export const TEST_PASSWORD = 'e2e-local-only-Pa55!';

/** Cliente com a chave service role do banco LOCAL: só para o setup dos testes. */
export const adminClient = (): SupabaseClient => {
  const { url, serviceKey } = localSupabase();
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
};

/** Cliente logado como a pessoa (com a chave publicável, como o app). Serve para preparar dados pelas mesmas RPCs. */
export async function signedClient(email: string): Promise<SupabaseClient> {
  const { url, publishableKey } = localSupabase();
  const client = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await client.auth.signInWithPassword({ email, password: TEST_PASSWORD });
  if (error) throw error;
  return client;
}

/**
 * Faz o login por senha (usuário criado só no banco local) e devolve os cookies de sessão exatamente como o
 * `@supabase/ssr` os grava no navegador (mesmo nome, codificação e divisão em pedaços). O app não ganha nenhuma
 * rota nem opção de login alternativo: os cookies entram no `storageState` do Playwright.
 */
export async function sessionCookies(email: string, domain: string): Promise<PlaywrightCookie[]> {
  const { url, publishableKey } = localSupabase();
  const jar = new Map<string, string>();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const { error } = await supabase.auth.signInWithPassword({ email, password: TEST_PASSWORD });
  if (error) throw error;
  const expires = Math.floor(Date.now() / 1000) + 60 * 60 * 24;
  return [...jar].map(([name, value]) => ({
    name,
    value,
    domain,
    path: '/',
    expires,
    httpOnly: false,
    secure: false,
    sameSite: 'Lax',
  }));
}
