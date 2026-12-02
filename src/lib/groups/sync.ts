import { supabaseBrowser } from '../supabase/client';
import { fetchSnapshot } from './api';
import type { RemoteSnapshot } from './rows';

export interface RemoteSession {
  snapshot: RemoteSnapshot;
  authUserId: string;
}

/** Resultado de uma busca: sem sessão (`session: null`), com sessão ou erro (o estado atual deve ser mantido). */
export type RemoteLoad = { ok: true; session: RemoteSession | null } | { ok: false; error: string };

/** uuid do usuário logado, ou `null` sem sessão. */
export async function currentAuthUserId(): Promise<string | null> {
  const { data } = await supabaseBrowser().auth.getUser();
  return data.user?.id ?? null;
}

/**
 * Busca o snapshot de grupos do usuário logado. Nunca lança: erro de rede/Supabase vira `{ ok: false }`
 * para o chamador manter o estado que já tem.
 */
export async function loadRemoteSession(
  deps: { userId?: () => Promise<string | null>; fetch?: typeof fetchSnapshot } = {},
): Promise<RemoteLoad> {
  try {
    const authUserId = await (deps.userId ?? currentAuthUserId)();
    if (!authUserId) return { ok: true, session: null };
    const r = await (deps.fetch ?? fetchSnapshot)();
    if (!r.ok) return { ok: false, error: r.error };
    return { ok: true, session: { snapshot: r.data, authUserId } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Falha de rede.' };
  }
}
