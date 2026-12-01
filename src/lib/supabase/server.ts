import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { supabaseEnv } from './env';

/** Cliente Supabase para Route Handlers e Server Actions (lê e grava os cookies de sessão da requisição). */
export async function supabaseServer() {
  const store = await cookies();
  const { url, key } = supabaseEnv();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Chamado de um Server Component (cookies só leitura): o proxy renova a sessão na próxima requisição.
        }
      },
    },
  });
}
