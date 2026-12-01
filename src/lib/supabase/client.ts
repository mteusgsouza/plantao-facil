'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseEnv } from './env';

let browserClient: SupabaseClient | undefined;

/** Cliente Supabase do navegador (um só por aba). A sessão fica nos cookies, compartilhada com o servidor. */
export function supabaseBrowser(): SupabaseClient {
  if (!browserClient) {
    const { url, key } = supabaseEnv();
    browserClient = createBrowserClient(url, key);
  }
  return browserClient;
}
