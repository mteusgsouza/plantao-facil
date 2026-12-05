import { supabaseBrowser } from '../supabase/client';
import { fetchSnapshot } from './api';
import type { RemoteSnapshot } from './rows';

export interface RemoteSession {
  snapshot: RemoteSnapshot;
  authUserId: string;
}

/**
 * Resultado de uma busca: sem sessão (`session: null`), com sessão ou erro (o estado atual deve ser mantido).
 * No erro, `authUserId` é a identidade lida quando ela é conhecida (`null` = sem sessão); ausente se nem a identidade foi lida.
 */
export type RemoteLoad =
  { ok: true; session: RemoteSession | null } | { ok: false; error: string; authUserId?: string | null };

/** uuid do usuário logado, ou `null` sem sessão. Lança se a sessão não puder ser lida (falha de rede não é logout). */
export async function currentAuthUserId(): Promise<string | null> {
  const { data, error } = await supabaseBrowser().auth.getSession();
  if (error) throw error;
  return data.session?.user.id ?? null;
}

/**
 * Busca o snapshot de grupos do usuário logado. Nunca lança: erro de rede/Supabase vira `{ ok: false }`
 * para o chamador manter o estado que já tem. Se a conta mudar durante a busca, o snapshot é descartado.
 */
export async function loadRemoteSession(
  deps: { userId?: () => Promise<string | null>; fetch?: typeof fetchSnapshot } = {},
): Promise<RemoteLoad> {
  let known: string | null | undefined;
  try {
    const readUserId = deps.userId ?? currentAuthUserId;
    const authUserId = await readUserId();
    known = authUserId;
    if (!authUserId) return { ok: true, session: null };
    const r = await (deps.fetch ?? fetchSnapshot)();
    if (!r.ok) return { ok: false, error: r.error, authUserId };
    known = undefined; // se a segunda leitura falhar, a identidade deixa de ser conhecida
    const after = await readUserId();
    if (after !== authUserId) {
      known = after;
      return { ok: false, error: 'A conta mudou durante a busca.', authUserId: after };
    }
    return { ok: true, session: { snapshot: r.data, authUserId } };
  } catch (e) {
    const error = e instanceof Error ? e.message : 'Falha de rede.';
    return known === undefined ? { ok: false, error } : { ok: false, error, authUserId: known };
  }
}
